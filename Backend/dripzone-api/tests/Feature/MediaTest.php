<?php

use App\Models\Brand;
use App\Models\Category;
use App\Models\Product;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

/** @property string $token */
beforeEach(function () {
    Storage::fake('media');
    config(['media.public_url' => 'https://cdn.test']);
    $this->token = User::factory()->create(['role' => 'owner'])->createToken('t')->plainTextToken;
});

function mediaProduct(): Product
{
    $b = Brand::firstOrCreate(['slug' => 'b'], ['name' => 'B']);
    $c = Category::firstOrCreate(['slug' => 'c'], ['name' => 'C']);
    $p = Product::create(['brand_id' => $b->id, 'category_id' => $c->id, 'name' => 'P', 'slug' => 'p' . uniqid(), 'published_at' => now()->subDay()]);
    $p->variants()->create(['sku' => 'S' . uniqid(), 'size' => '42', 'price_xof' => 45000]);

    return $p;
}

function upload($test, ?UploadedFile $file = null)
{
    return $test->withToken($test->token)->postJson('/api/v1/control/media', [
        'file' => $file ?? UploadedFile::fake()->image('shoe.jpg', 1200, 900),
    ]);
}

it('exige l\'authentification', function () {
    $this->postJson('/api/v1/control/media', [])->assertUnauthorized();
});

it('stocke trois variantes WebP ré-encodées', function () {
    $res = upload($this)->assertCreated();

    $base = \App\Models\Media::first()->base_path;
    foreach (['lg', 'md', 'thumb'] as $k) {
        expect(Storage::disk('media')->exists("{$base}/{$k}.webp"))->toBeTrue();
    }
    $bytes = Storage::disk('media')->get("{$base}/lg.webp");
    expect(substr($bytes, 0, 4))->toBe('RIFF')->and(substr($bytes, 8, 4))->toBe('WEBP');
    expect($res->json('data.urls.thumb'))->toStartWith('https://cdn.test/media/');
    expect($res->json('data.width'))->toBe(1200);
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

    $this->withToken($this->token)->postJson("/api/v1/control/products/{$p->id}/images", ['media_id' => $mediaId])
        ->assertCreated();

    $res = $this->getJson("/api/v1/store/products/{$p->slug}")->assertOk();
    expect($res->json('data.images.0.urls.md'))->toContain('/md.webp');
    expect($res->json('data.images.0.width'))->toBe(1200);
});

it('refuse d\'associer deux fois la même image', function () {
    $p = mediaProduct();
    $mediaId = upload($this)->json('data.id');
    $url = "/api/v1/control/products/{$p->id}/images";

    $this->withToken($this->token)->postJson($url, ['media_id' => $mediaId])->assertCreated();
    $this->withToken($this->token)->postJson($url, ['media_id' => $mediaId])
        ->assertStatus(422)->assertJsonValidationErrors('media_id');
});

it('refuse une variante d\'un autre produit', function () {
    $p = mediaProduct();
    $other = mediaProduct();
    $mediaId = upload($this)->json('data.id');

    $this->withToken($this->token)->postJson("/api/v1/control/products/{$p->id}/images", [
        'media_id' => $mediaId, 'variant_id' => $other->variants->first()->id,
    ])->assertStatus(422)->assertJsonValidationErrors('variant_id');
});

it('réordonne les images', function () {
    $p = mediaProduct();
    $ids = [];
    foreach (range(1, 2) as $i) {
        $m = upload($this, UploadedFile::fake()->image("i{$i}.jpg", 800, 800))->json('data.id');
        $ids[] = $this->withToken($this->token)->postJson("/api/v1/control/products/{$p->id}/images", ['media_id' => $m])->json('id');
    }

    $this->withToken($this->token)->putJson("/api/v1/control/products/{$p->id}/images/order", ['ids' => array_reverse($ids)])
        ->assertOk();

    expect($p->images()->pluck('id')->all())->toBe(array_reverse($ids));
});

it('refuse un ordre incomplet', function () {
    $p = mediaProduct();
    $m = upload($this)->json('data.id');
    $this->withToken($this->token)->postJson("/api/v1/control/products/{$p->id}/images", ['media_id' => $m]);

    $this->withToken($this->token)->putJson("/api/v1/control/products/{$p->id}/images/order", ['ids' => [999]])
        ->assertStatus(422);
});

it('refuse de supprimer une image utilisée', function () {
    $p = mediaProduct();
    $m = upload($this)->json('data.id');
    $this->withToken($this->token)->postJson("/api/v1/control/products/{$p->id}/images", ['media_id' => $m]);

    $this->withToken($this->token)->deleteJson("/api/v1/control/media/{$m}")->assertStatus(409);
});

it('supprime une image libre avec ses fichiers', function () {
    $m = upload($this)->json('data.id');
    $media = \App\Models\Media::find($m);
    $paths = $media->paths();

    $this->withToken($this->token)->deleteJson("/api/v1/control/media/{$m}")->assertNoContent();

    foreach ($paths as $path) {
        expect(Storage::disk('media')->exists($path))->toBeFalse();
    }
});
