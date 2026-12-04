<?php

namespace App\Http\Requests\Control;

use Illuminate\Foundation\Http\FormRequest;

class OrderRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'customer_name' => ['required', 'string', 'max:150'],
            'customer_phone' => ['required', 'string', 'max:30'],
            'customer_email' => ['nullable', 'email', 'max:255'],
            'delivery_address' => ['required', 'string', 'max:1000'],
            'delivery_city' => ['nullable', 'string', 'max:120'],
            'delivery_instructions' => ['nullable', 'string', 'max:1000'],
            'delivery_fee_xof' => ['nullable', 'integer', 'min:0', 'max:100000000'],
            'promo_code' => ['nullable', 'string', 'max:32'],
            'items' => ['required', 'array', 'min:1', 'max:30'],
            'items.*.variant_id' => ['required', 'integer', 'distinct', 'exists:product_variants,id'],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:50'],
        ];
    }
}
