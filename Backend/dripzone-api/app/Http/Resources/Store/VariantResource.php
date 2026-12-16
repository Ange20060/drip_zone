<?php
namespace App\Http\Resources\Store;

use App\Support\Availability;
use Illuminate\Http\Resources\Json\JsonResource;

class VariantResource extends JsonResource
{
    public function toArray($request): array
    {
        $availability = Availability::storefrontVariant($this->resource);

        return [
            'id' => $this->id,
            'sku' => $this->sku,
            'size' => $this->size,
            'color' => $this->color,
            'price_xof' => $this->price_xof,
            'availability' => $availability,
            'lead_days' => $this->when($availability === 'pre_order', $this->preorder_lead_days),
        ];
    }
}
