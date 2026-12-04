<?php

namespace App\Http\Resources\Control;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ProductResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $data = parent::toArray($request);

        if ($this->relationLoaded('images')) {
            $data['images'] = $this->images->map(function ($image) use ($request) {
                $imageData = $image->toArray();
                $imageData['media'] = $image->relationLoaded('media') && $image->media
                    ? (new MediaResource($image->media))->toArray($request)
                    : null;

                return $imageData;
            })->values()->all();
        }

        return $data;
    }
}
