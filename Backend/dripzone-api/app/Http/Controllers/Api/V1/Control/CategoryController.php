<?php
namespace App\Http\Controllers\Api\V1\Control;

use App\Http\Controllers\Controller;
use App\Http\Requests\Control\CategoryRequest;
use App\Models\{AuditLog, Category};
use App\Support\Slugger;
use Illuminate\Http\{JsonResponse, Request, Response};

class CategoryController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json(['data' => Category::withCount('products')->orderBy('position')->orderBy('name')->get()]);
    }

    public function store(CategoryRequest $request): JsonResponse
    {
        $data = $request->validated();
        $data['slug'] = Slugger::unique(Category::class, $data['slug'] ?? $data['name']);
        $category = Category::create($data);
        AuditLog::record('category.created', $request->user()->id, subject: $category);

        return response()->json($category, 201);
    }

    public function update(CategoryRequest $request, Category $category): JsonResponse
    {
        $category->update($request->validated());
        AuditLog::record('category.updated', $request->user()->id, subject: $category);

        return response()->json($category);
    }

    public function destroy(Request $request, Category $category): Response
    {
        abort_if($category->children()->exists(), 409, 'Cette catégorie a des sous-catégories.');
        abort_if($category->products()->withTrashed()->exists(), 409, 'Cette catégorie a des produits.');
        $category->delete();
        AuditLog::record('category.deleted', $request->user()->id, ['name' => $category->name]);

        return response()->noContent();
    }
}
