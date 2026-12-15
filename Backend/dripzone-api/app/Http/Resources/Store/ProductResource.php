<?php
namespace App\Http\Resources\Store;

use App\Support\Availability;
use Illuminate\Http\Resources\Json\JsonResource;

class ProductResource extends JsonResource
{
    protected string $variantResource = VariantResource::class;

    public function toArray($request): array
    {
        return [
            'id' => $this->id,
            'slug' => $this->slug,
            'name' => $this->name,
            'brand' => $this->brand?->only(['name', 'slug']),
            'category' => $this->category?->only(['name', 'slug']),
            'is_featured' => $this->is_featured,
            'price_from' => $this->min_price ?? $this->variants->min('price_xof'),
            'availability' => Availability::product($this->variants),
            'images' => $this->images->map(fn ($image) => [
                'variant_id' => $image->variant_id,
                'urls' => $image->media ? $image->media->urls() : null,
                'alt' => $image->alt ?? $image->media?->alt ?? $this->name,
                'width' => $image->media?->width,
                'height' => $image->media?->height,
            ])->values(),
            'variants' => ($this->variantResource)::collection($this->variants),
            // description : uniquement sur la fiche produit
            'description' => $this->when($request->route('slug') !== null, $this->description),
        ];
    }
}
