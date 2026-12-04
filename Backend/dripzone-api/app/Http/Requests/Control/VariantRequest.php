<?php
namespace App\Http\Requests\Control;

use App\Models\ProductVariant;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class VariantRequest extends FormRequest
{
    public function authorize(): bool { return true; }

    /** Règles réutilisables (variante seule ou imbriquée dans un produit). */
    public static function fields(
        string $p = '',
        bool $partial = false,
        ?int $ignoreId = null,
        bool $skuOptional = false,
    ): array
    {
        $req = $partial ? 'sometimes' : 'required';
        $skuReq = $partial || $skuOptional ? 'sometimes' : 'required';

        return [
            "{$p}sku" => [$skuReq, 'nullable', 'string', 'max:64', 'regex:/^[A-Za-z0-9._-]+$/',
                Rule::unique('product_variants', 'sku')->ignore($ignoreId),
                ...($p ? ['distinct'] : [])],
            "{$p}size" => ['nullable', 'string', 'max:20'],
            "{$p}color" => ['nullable', 'string', 'max:40'],
            "{$p}price_xof" => [$req, 'integer', 'min:1', 'max:100000000'],
            "{$p}cost_xof" => ['nullable', 'integer', 'min:0', 'max:100000000'],
            "{$p}is_preorderable" => ['sometimes', 'boolean'],
            "{$p}preorder_lead_days" => ['nullable', 'integer', 'min:1', 'max:365',
                "required_if:{$p}is_preorderable,true"],
            "{$p}is_active" => ['sometimes', 'boolean'],
        ];
    }

    public function rules(): array
    {
        return self::fields('', ! $this->isMethod('POST'), $this->route('variant')?->id);
    }

    public function after(): array
    {
        return [function ($validator) {
            $variant = $this->route('variant');
            $productId = $variant?->product_id ?? $this->route('product')?->id;

            $dup = ProductVariant::where('product_id', $productId)
                ->where('size', $this->input('size', $variant?->size))
                ->where('color', $this->input('color', $variant?->color))
                ->when($variant, fn ($q) => $q->whereKeyNot($variant->id))
                ->exists();

            if ($dup) {
                $validator->errors()->add('size', 'Cette combinaison taille/couleur existe déjà pour ce produit.');
            }
        }];
    }
}
