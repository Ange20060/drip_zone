<?php
namespace App\Http\Requests\Control;

use Illuminate\Foundation\Http\FormRequest;

class UploadMediaRequest extends FormRequest
{
    public function authorize(): bool { return true; }

    public function rules(): array
    {
        $min = config('media.min_px');
        $max = config('media.max_px');

        return [
            'file' => [
                'bail', 'required', 'file',
                'mimetypes:image/jpeg,image/png,image/webp', // type MIME réel, pas l'extension
                'max:' . config('media.max_kb'),
                "dimensions:min_width={$min},min_height={$min},max_width={$max},max_height={$max}",
            ],
            'folder' => ['nullable', 'string', 'max:60', 'regex:/^[a-z0-9-]+$/'],
            'alt' => ['nullable', 'string', 'max:200'],
        ];
    }

    public function messages(): array
    {
        return [
            'file.mimetypes' => 'Formats acceptés : JPEG, PNG, WebP.',
            'file.dimensions' => 'Image entre ' . config('media.min_px') . ' et ' . config('media.max_px') . ' px par côté.',
            'file.max' => 'Fichier trop lourd (' . (config('media.max_kb') / 1024) . ' Mo maximum).',
        ];
    }
}
