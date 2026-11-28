<?php
namespace App\Http\Controllers\Api\V1\Control;

use App\Http\Controllers\Controller;
use App\Http\Requests\Control\BrandRequest;
use App\Models\{AuditLog, Brand};
use App\Support\Slugger;
use Illuminate\Http\{JsonResponse, Request, Response};

class BrandController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json(['data' => Brand::withCount('products')->orderBy('name')->get()]);
    }

    public function store(BrandRequest $request): JsonResponse
    {
        $data = $request->validated();
        $data['slug'] = Slugger::unique(Brand::class, $data['slug'] ?? $data['name']);
        $brand = Brand::create($data);
        AuditLog::record('brand.created', $request->user()->id, subject: $brand);

        return response()->json($brand, 201);
    }

    public function update(BrandRequest $request, Brand $brand): JsonResponse
    {
        $brand->update($request->validated());
        AuditLog::record('brand.updated', $request->user()->id, subject: $brand);

        return response()->json($brand);
    }

    public function destroy(Request $request, Brand $brand): Response
    {
        abort_if($brand->products()->withTrashed()->exists(), 409, 'Cette marque a des produits : supprime ou déplace-les d\'abord.');
        $brand->delete();
        AuditLog::record('brand.deleted', $request->user()->id, ['name' => $brand->name]);

        return response()->noContent();
    }
}
