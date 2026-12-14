<?php

use App\Models\Brand;
use App\Models\Category;
use App\Models\Media;
use App\Models\Product;
use App\Models\User;
use App\Services\CloudinaryMediaStorage;
use Cloudinary\FileUtils;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

beforeEach(function () {
    config(['media.disk' => 'media']);
    Storage::fake(config('media.disk'));
    config(['media.public_url' => 'https://cdn.test']);
});

function mediaProduct(): Product
{
    $b = Brand::firstOrCreate(['slug' => 'b'], ['name' => 'B']);
    $c = Category::firstOrCreate(['slug' => 'c'], ['name' => 'C']);
    $p = Product::create(['brand_id' => $b->id, 'category_id' => $c->id, 'name' => 'P', 'slug' => 'p'.uniqid(), 'published_at' => now()->subDay()]);
    $p->variants()->create(['sku' => 'S'.uniqid(), 'size' => '42', 'price_xof' => 45000]);

    return $p;
}

function upload($test, ?UploadedFile $file = null)
{
    return asOwner($test)->postJson('/api/v1/control/media', [
        'file' => $file ?? UploadedFile::fake()->image('shoe.jpg', 1200, 900),
    ]);
}

function asOwner($test)
{
    $token = User::factory()->create(['role' => 'owner'])->createToken('media-test')->plainTextToken;

    return $test->withToken($token);
}

it('exige l\'authentification', function () {
    $this->postJson('/api/v1/control/media', [])->assertUnauthorized();
});

it('stocke trois variantes WebP ré-encodées', function () {
    $res = upload($this)->assertCreated();

    $base = Media::first()->base_path;
    foreach (['lg', 'md', 'thumb'] as $k) {
        expect(Storage::disk(config('media.disk'))->exists("{$base}/{$k}.webp"))->toBeTrue();
    }
    $bytes = Storage::disk(config('media.disk'))->get("{$base}/lg.webp");
    expect(substr($bytes, 0, 4))->toBe('RIFF')->and(substr($bytes, 8, 4))->toBe('WEBP');
    expect($res->json('data.urls.thumb'))->toStartWith('https://cdn.test/media/');
    expect($res->json('data.width'))->toBe(1200);
});

it('génère des urls Cloudinary pour chaque taille de média', function () {
    config(['services.cloudinary.url' => 'cloudinary://test-key:test-secret@test-cloud']);

    $urls = app(CloudinaryMediaStorage::class)->urls('media/2026/12/test-image');

    expect($urls)->toHaveKeys(['lg', 'md', 'thumb'])
        ->and($urls['thumb'])->toContain('/image/upload/v1/media/2026/12/test-image/thumb.webp');
});

it('reconnaît les octets binaires dans le format Data URI Cloudinary', function () {
    $bytes = "\x00\xFFWEBP\x00";
    $dataUri = 'data:image/webp;base64,'.base64_encode($bytes);

    expect(FileUtils::isBase64Data($dataUri))->toBeTruthy()
        ->and(base64_decode(substr($dataUri, strpos($dataUri, ',') + 1), true))->toBe($bytes);
});

it('refuse un fichier qui n\'est pas une image', function () {
    upload($this, UploadedFile::fake()->create('doc.pdf', 100, 'application/pdf'))
        ->assertStatus(422)->assertJsonValidationErrors('file');
});

it('refuse un script déguisé en image', function () {
    upload($this, UploadedFile::fake()->createWithContent('evil.jpg', '<?php echo "x";'))
        ->assertStatus(422)->assertJsonValidationErrors('file');
});

it('refuse un SVG', function () {
    $svg = '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>';
    upload($this, UploadedFile::fake()->createWithContent('a.svg', $svg))
        ->assertStatus(422);
});

it('refuse une image trop petite', function () {
    upload($this, UploadedFile::fake()->image('tiny.jpg', 100, 100))->assertStatus(422);
});

it('refuse une image trop lourde', function () {
    upload($this, UploadedFile::fake()->image('big.jpg', 1200, 900)->size(9000))->assertStatus(422);
});

it('associe une image à un produit et l\'expose publiquement', function () {
    $p = mediaProduct();
    $mediaId = upload($this)->json('data.id');

    asOwner($this)->postJson("/api/v1/control/products/{$p->id}/images", ['media_id' => $mediaId])
        ->assertCreated();

    $res = $this->getJson("/api/v1/store/products/{$p->slug}")->assertOk();
    expect($res->json('data.images.0.urls.md'))->toContain('/md.webp');
    expect($res->json('data.images.0.width'))->toBe(1200);
});

it('expose les urls des images dans le catalogue Control', function () {
    $p = mediaProduct();
    $mediaId = upload($this)->json('data.id');
    asOwner($this)->postJson("/api/v1/control/products/{$p->id}/images", ['media_id' => $mediaId])->assertCreated();

    $res = asOwner($this)->getJson('/api/v1/control/products')->assertOk();

    expect($res->json('data.0.images.0.media.urls.thumb'))->toStartWith('https://cdn.test/media/');
});

it('refuse d\'associer deux fois la même image', function () {
    $p = mediaProduct();
    $mediaId = upload($this)->json('data.id');
    $url = "/api/v1/control/products/{$p->id}/images";

    asOwner($this)->postJson($url, ['media_id' => $mediaId])->assertCreated();
    asOwner($this)->postJson($url, ['media_id' => $mediaId])
        ->assertStatus(422)->assertJsonValidationErrors('media_id');
});

it('refuse une variante d\'un autre produit', function () {
    $p = mediaProduct();
    $other = mediaProduct();
    $mediaId = upload($this)->json('data.id');

    asOwner($this)->postJson("/api/v1/control/products/{$p->id}/images", [
        'media_id' => $mediaId, 'variant_id' => $other->variants->first()->id,
    ])->assertStatus(422)->assertJsonValidationErrors('variant_id');
});

it('réordonne les images', function () {
    $p = mediaProduct();
    $ids = [];
    foreach (range(1, 2) as $i) {
        $m = upload($this, UploadedFile::fake()->image("i{$i}.jpg", 800, 800))->json('data.id');
        $ids[] = asOwner($this)->postJson("/api/v1/control/products/{$p->id}/images", ['media_id' => $m])->json('id');
    }

    asOwner($this)->putJson("/api/v1/control/products/{$p->id}/images/order", ['ids' => array_reverse($ids)])
        ->assertOk();

    expect($p->images()->pluck('id')->all())->toBe(array_reverse($ids));
});

it('refuse un ordre incomplet', function () {
    $p = mediaProduct();
    $m = upload($this)->json('data.id');
    asOwner($this)->postJson("/api/v1/control/products/{$p->id}/images", ['media_id' => $m]);

    asOwner($this)->putJson("/api/v1/control/products/{$p->id}/images/order", ['ids' => [999]])
        ->assertStatus(422);
});

it('refuse de supprimer une image utilisée', function () {
    $p = mediaProduct();
    $m = upload($this)->json('data.id');
    asOwner($this)->postJson("/api/v1/control/products/{$p->id}/images", ['media_id' => $m]);

    asOwner($this)->deleteJson("/api/v1/control/media/{$m}")->assertStatus(409);
});

it('supprime une image libre avec ses fichiers', function () {
    $m = upload($this)->json('data.id');
    $media = Media::find($m);
    $paths = $media->paths();

    asOwner($this)->deleteJson("/api/v1/control/media/{$m}")->assertNoContent();

    foreach ($paths as $path) {
        expect(Storage::disk(config('media.disk'))->exists($path))->toBeFalse();
    }
});
