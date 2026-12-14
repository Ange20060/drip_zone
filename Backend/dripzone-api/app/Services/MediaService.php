<?php

namespace App\Services;

use App\Models\Media;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Intervention\Image\Drivers\Gd\Driver;
use Intervention\Image\Encoders\WebpEncoder;
use Intervention\Image\ImageManager;

class MediaService
{
    public function __construct(private CloudinaryMediaStorage $cloudinary) {}

    public function store(UploadedFile $file, ?string $folder, ?string $alt, ?int $userId): Media
    {
        $diskName = config('media.disk');
        $isCloudinary = $diskName === 'cloudinary';
        $disk = $isCloudinary ? null : Storage::disk($diskName);
        // Décodage puis ré-encodage : supprime EXIF/GPS et tout contenu embarqué
        $image = (new ImageManager(new Driver))->decode($file->getRealPath());
        $width = $image->width();
        $height = $image->height();

        $base = 'media/'.now()->format('Y/m').'/'.Str::uuid();
        $written = [];
        $uploaded = [];
        $total = 0;

        try {
            foreach (config('media.sizes') as $key => $maxWidth) {
                $image->scaleDown(width: $maxWidth); // ne agrandit jamais
                $bytes = (string) $image->encode(new WebpEncoder(config('media.quality'), strip: true));
                $path = "{$base}/{$key}.webp";

                if ($isCloudinary) {
                    $uploaded[] = $this->cloudinary->upload($bytes, "{$base}/{$key}");
                } else {
                    if (! $disk->put($path, $bytes, [
                        'ContentType' => 'image/webp',
                        'CacheControl' => 'public, max-age=31536000, immutable',
                    ])) {
                        throw new \RuntimeException('Impossible d’enregistrer le fichier image.');
                    }
                    $written[] = $path;
                }
                $total += strlen($bytes);
            }

            return Media::create([
                'disk' => $diskName,
                'base_path' => $base,
                'original_name' => Str::limit(basename($file->getClientOriginalName()), 180, ''),
                'folder' => $folder,
                'alt' => $alt,
                'width' => $width,
                'height' => $height,
                'size_bytes' => $total,
                'created_by' => $userId,
            ]);
        } catch (\Throwable $e) {
            if ($isCloudinary && $uploaded) {
                $this->cloudinary->delete($uploaded);
            } elseif ($written) {
                $disk->delete($written);
            }
            throw $e;
        }
    }

    public function delete(Media $media): void
    {
        $paths = $media->paths();
        if ($media->disk === 'cloudinary') {
            $this->cloudinary->delete($paths);
        } else {
            Storage::disk($media->disk)->delete($paths);
        }
        $media->delete();
    }
}
