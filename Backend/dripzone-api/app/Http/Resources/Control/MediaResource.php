<?php
namespace App\Http\Resources\Control;

use Illuminate\Http\Resources\Json\JsonResource;

class MediaResource extends JsonResource
{
    public function toArray($request): array
    {
        return [
            'id' => $this->id,
            'original_name' => $this->original_name,
            'folder' => $this->folder,
            'alt' => $this->alt,
            'width' => $this->width,
            'height' => $this->height,
            'size_bytes' => $this->size_bytes,
            'urls' => $this->urls(),
            'created_at' => $this->created_at,
        ];
    }
}
