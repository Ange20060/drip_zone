<?php
namespace App\Http\Requests\Control;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ProductRequest extends FormRequest
{
    public function authorize(): bool { return true; }

    public function rules(): array
    {
        $create = $this->isMethod('POST');
        $req = $create ? 'required' : 'sometimes';
        $id = $this->route('product')?->id;

        $rules = [
            'brand_id' => ['nullable', 'integer', 'exists:brands,id'],
            'category_id' => [$req, 'integer', 'exists:categories,id'],
            'name' => [$req, 'string', 'max:180'],
            'slug' => ['nullable', 'string', 'max:200', 'regex:/^[a-z0-9-]+$/', Rule::unique('products', 'slug')->ignore($id)],
            'description' => ['nullable', 'string', 'max:5000'],
            'is_featured' => ['sometimes', 'boolean'],
            'is_active' => ['sometimes', 'boolean'],
            'published_at' => ['nullable', 'date'],
        ];

        if ($create) {
            $rules['variants'] = ['required', 'array', 'min:1', 'max:60'];
            $rules += VariantRequest::fields('variants.*.', skuOptional: true);
        }

        return $rules;
    }
}
