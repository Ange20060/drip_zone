<?php
namespace App\Http\Requests\Control;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class PurchaseOrderRequest extends FormRequest
{
    public function authorize(): bool { return true; }

    public function rules(): array
    {
        $create = $this->isMethod('POST');

        return [
            'supplier_id' => $create
                ? ['required', 'integer', Rule::exists('suppliers', 'id')->where('is_active', true)->whereNull('deleted_at')]
                : ['prohibited'],
            'expected_at' => ['nullable', 'date', 'after_or_equal:today'],
            'note' => ['nullable', 'string', 'max:2000'],
            'items' => [$create ? 'required' : 'sometimes', 'array', 'min:1', 'max:100'],
            'items.*.variant_id' => ['required', 'integer', 'exists:product_variants,id', 'distinct'],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:10000'],
            'items.*.unit_cost_xof' => ['nullable', 'integer', 'min:0', 'max:100000000'],
        ];
    }
}
