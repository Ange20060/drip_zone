<?php
namespace App\Http\Requests\Control;

use Illuminate\Foundation\Http\FormRequest;

class AttachImageRequest extends FormRequest
{
    public function authorize(): bool { return true; }

    public function rules(): array
    {
        return [
            'media_id' => ['required', 'integer', 'exists:media,id'],
            'variant_id' => ['nullable', 'integer'],
            'alt' => ['nullable', 'string', 'max:200'],
        ];
    }

    public function after(): array
    {
        return [function ($v) {
            $product = $this->route('product');

            if (($vid = $this->input('variant_id')) && ! $product->variants()->whereKey($vid)->exists()) {
                $v->errors()->add('variant_id', 'Cette variante n\'appartient pas à ce produit.');
            }
            if ($this->input('media_id') && $product->images()->where('media_id', $this->input('media_id'))->exists()) {
                $v->errors()->add('media_id', 'Cette image est déjà associée à ce produit.');
            }
        }];
    }
}
