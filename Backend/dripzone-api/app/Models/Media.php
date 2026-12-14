<?php

namespace App\Models;

use App\Services\CloudinaryMediaStorage;
use Illuminate\Database\Eloquent\Model;

class Media extends Model
{
    protected $table = 'media';

    protected $fillable = [
        'disk', 'base_path', 'original_name', 'folder', 'alt',
        'width', 'height', 'size_bytes', 'created_by',
    ];

    /** @return array<string,string> thumb|md|lg => URL publique */
    public function urls(): array
    {
        if ($this->disk === 'cloudinary') {
            return app(CloudinaryMediaStorage::class)->urls($this->base_path);
        }

        $base = rtrim((string) config('media.public_url'), '/');

        return collect(config('media.sizes'))->keys()
            ->mapWithKeys(fn ($k) => [$k => "{$base}/{$this->base_path}/{$k}.webp"])
            ->all();
    }

    public function paths(): array
    {
        if ($this->disk === 'cloudinary') {
            return collect(config('media.sizes'))
                ->keys()
                ->map(fn ($size) => "{$this->base_path}/{$size}")
                ->all();
        }

        return collect(config('media.sizes'))->keys()
            ->map(fn ($k) => "{$this->base_path}/{$k}.webp")->all();
    }
}
