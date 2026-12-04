<?php
namespace App\Http\Controllers\Api\V1\Control;

use App\Http\Controllers\Controller;
use App\Http\Requests\Control\ProductRequest;
use App\Http\Resources\Control\ProductResource;
use App\Models\{AuditLog, Product};
use App\Support\Slugger;
use Illuminate\Http\{JsonResponse, Request, Response};
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;

class ProductController extends Controller
{
    private const WITH = ['brand:id,name,slug', 'category:id,name,slug', 'images.media', 'variants.inventory'];

    public function index(Request $request)
    {
        $products = Product::with(self::WITH)
            ->when($request->query('q'), fn ($q, $t) => $q->where('name', 'ilike', '%' . addcslashes($t, '%_\\') . '%'))
            ->when($request->filled('brand_id'), fn ($q) => $q->where('brand_id', $request->integer('brand_id')))
            ->when($request->filled('active'), fn ($q) => $q->where('is_active', $request->boolean('active')))
            ->latest('id')
            ->paginate(20);

        return ProductResource::collection($products);
    }

    public function store(ProductRequest $request): JsonResponse
    {
        $data = $request->validated();

        $product = DB::transaction(function () use ($data) {
            $variants = array_values(Arr::pull($data, 'variants', []));
            $data['slug'] = Slugger::unique(Product::class, $data['slug'] ?? $data['name']);
            $product = Product::create($data);

            foreach ($variants as $index => &$variant) {
                if (empty($variant['sku'])) {
                    $variant['sku'] = sprintf('DZ-P%06d-V%02d', $product->id, $index + 1);
                }
            }
            unset($variant);

            $product->variants()->createMany($variants);

            return $product;
        });

        AuditLog::record('product.created', $request->user()->id, subject: $product);

        return (new ProductResource($product->load(self::WITH)))->response()->setStatusCode(201);
    }

    public function show(Product $product): ProductResource
    {
        return new ProductResource($product->load(self::WITH));
    }

    public function update(ProductRequest $request, Product $product): ProductResource
    {
        $product->update($request->validated());
        AuditLog::record('product.updated', $request->user()->id, subject: $product);

        return new ProductResource($product->load(self::WITH));
    }

    public function destroy(Request $request, Product $product): Response
    {
        $product->delete(); // suppression logique : l'historique des commandes reste intact
        AuditLog::record('product.deleted', $request->user()->id, ['name' => $product->name]);

        return response()->noContent();
    }
}

