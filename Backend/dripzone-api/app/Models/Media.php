<?php
namespace App\Models;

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
        $base = rtrim((string) config('media.public_url'), '/');

        return collect(config('media.sizes'))->keys()
            ->mapWithKeys(fn ($k) => [$k => "{$base}/{$this->base_path}/{$k}.webp"])
            ->all();
    }

    public function paths(): array
    {
        return collect(config('media.sizes'))->keys()
            ->map(fn ($k) => "{$this->base_path}/{$k}.webp")->all();
    }
}
