<?php
namespace App\Http\Controllers\Api\V1\Control;

use App\Http\Controllers\Controller;
use App\Http\Requests\Control\UploadMediaRequest;
use App\Http\Resources\Control\MediaResource;
use App\Models\{AuditLog, Media, ProductImage};
use App\Services\MediaService;
use Illuminate\Http\{JsonResponse, Request, Response};

class MediaController extends Controller
{
    public function index(Request $request)
    {
        $filters = $request->validate([
            'folder' => ['nullable', 'string', 'max:60'],
            'q' => ['nullable', 'string', 'max:100'],
        ]);
        $media = Media::query()
            ->when($filters['folder'] ?? null, fn ($q, $f) => $q->where('folder', $f))
            ->when($filters['q'] ?? null, function ($q, $term) {
                $like = '%' . str_replace(['!', '%', '_'], ['!!', '!%', '!_'], $term) . '%';
                $q->whereRaw("LOWER(original_name) LIKE LOWER(?) ESCAPE '!'", [$like]);
            })
            ->latest('id')
            ->paginate(30);

        return MediaResource::collection($media);
    }

    public function store(UploadMediaRequest $request, MediaService $service): JsonResponse
    {
        $media = $service->store(
            $request->file('file'),
            $request->input('folder'),
            $request->input('alt'),
            $request->user()->id,
        );
        AuditLog::record('media.uploaded', $request->user()->id, subject: $media);

        return (new MediaResource($media))->response()->setStatusCode(201);
    }

    public function update(Request $request, Media $media): MediaResource
    {
        $media->update($request->validate([
            'alt' => ['nullable', 'string', 'max:200'],
            'folder' => ['nullable', 'string', 'max:60', 'regex:/^[a-z0-9-]+$/'],
        ]));

        return new MediaResource($media);
    }

    public function destroy(Request $request, Media $media, MediaService $service): Response
    {
        abort_if(
            ProductImage::where('media_id', $media->id)->exists(),
            409,
            'Cette image est utilisée par un produit : retire-la d\'abord.',
        );

        $service->delete($media);
        AuditLog::record('media.deleted', $request->user()->id, ['name' => $media->original_name]);

        return response()->noContent();
    }
}
