<?php
namespace App\Http\Requests\Store;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class CatalogIndexRequest extends FormRequest
{
    public function authorize(): bool { return true; }

    public function rules(): array
    {
        return [
            'q' => ['nullable', 'string', 'max:80'],
            'category' => ['nullable', 'string', 'max:140'],
            'brand' => ['nullable', 'array', 'max:20'],
            'brand.*' => ['string', 'max:140'],
            'price_min' => ['nullable', 'integer', 'min:0'],
            'price_max' => ['nullable', 'integer', 'min:0'],
            'availability' => ['nullable', Rule::in(['in_stock', 'pre_order'])],
            'size' => ['nullable', 'array', 'max:20'],
            'size.*' => ['string', 'max:20'],
            'color' => ['nullable', 'array', 'max:20'],
            'color.*' => ['string', 'max:40'],
            'featured' => ['nullable', 'boolean'],
            'sort' => ['nullable', Rule::in(['newest', 'price_asc', 'price_desc', 'name'])],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:48'],
        ];
    }
}
