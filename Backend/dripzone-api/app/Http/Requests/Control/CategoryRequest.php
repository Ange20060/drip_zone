<?php
namespace App\Http\Requests\Control;

use App\Models\Category;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class CategoryRequest extends FormRequest
{
    public function authorize(): bool { return true; }

    public function rules(): array
    {
        $id = $this->route('category')?->id;
        $req = $this->isMethod('POST') ? 'required' : 'sometimes';

        return [
            'name' => [$req, 'string', 'max:120'],
            'slug' => ['nullable', 'string', 'max:140', 'regex:/^[a-z0-9-]+$/', Rule::unique('categories', 'slug')->ignore($id)],
            'parent_id' => ['nullable', 'integer', 'exists:categories,id', Rule::notIn([$id])],
            'position' => ['sometimes', 'integer', 'min:0', 'max:65000'],
        ];
    }

    public function after(): array
    {
        return [function ($validator) {
            // Deux niveaux maximum : le parent doit être une catégorie racine
            if ($pid = $this->input('parent_id')) {
                if (Category::whereKey($pid)->whereNotNull('parent_id')->exists()) {
                    $validator->errors()->add('parent_id', 'Deux niveaux de catégories maximum.');
                }
            }
        }];
    }
}
