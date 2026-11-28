<?php
namespace App\Http\Requests\Control;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class BrandRequest extends FormRequest
{
    public function authorize(): bool { return true; } // accès protégé par role:owner

    public function rules(): array
    {
        $id = $this->route('brand')?->id;
        $req = $this->isMethod('POST') ? 'required' : 'sometimes';

        return [
            'name' => [$req, 'string', 'max:120'],
            'slug' => ['nullable', 'string', 'max:140', 'regex:/^[a-z0-9-]+$/', Rule::unique('brands', 'slug')->ignore($id)],
            'is_own' => ['sometimes', 'boolean'],
        ];
    }
}
