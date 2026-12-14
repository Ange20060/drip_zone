<?php

namespace App\Services;

use Cloudinary\Cloudinary;
use RuntimeException;

class CloudinaryMediaStorage
{
    private ?Cloudinary $client = null;

    public function upload(string $bytes, string $publicId): string
    {
        $dataUri = 'data:image/webp;base64,'.base64_encode($bytes);
        $result = $this->client()->uploadApi()->upload($dataUri, [
            'public_id' => $publicId,
            'format' => 'webp',
            'overwrite' => false,
            'resource_type' => 'image',
        ]);

        return (string) $result['public_id'];
    }

    public function delete(array $publicIds): void
    {
        $api = $this->client()->uploadApi();

        foreach ($publicIds as $publicId) {
            $result = $api->destroy($publicId);
            if (($result['result'] ?? null) !== 'ok') {
                throw new RuntimeException("Cloudinary n’a pas supprimé l’image {$publicId}.");
            }
        }
    }

    /** @return array<string,string> */
    public function urls(string $basePath): array
    {
        $cloudinary = $this->client();

        return collect(config('media.sizes'))
            ->keys()
            ->mapWithKeys(function (string $size) use ($basePath, $cloudinary) {
                $image = $cloudinary->image("{$basePath}/{$size}");
                $image->setFormat('webp');

                return [$size => (string) $image->toUrl()];
            })
            ->all();
    }

    private function client(): Cloudinary
    {
        if ($this->client) {
            return $this->client;
        }

        $url = config('services.cloudinary.url');
        if ($this->isConfigured($url)) {
            return $this->client = new Cloudinary($url);
        }

        $cloudName = config('services.cloudinary.cloud_name');
        $apiKey = config('services.cloudinary.api_key');
        $apiSecret = config('services.cloudinary.api_secret');

        if (! $this->isConfigured($cloudName) || ! $this->isConfigured($apiKey) || ! $this->isConfigured($apiSecret)) {
            throw new RuntimeException(
                'Cloudinary n’est pas configuré. Renseigne CLOUDINARY_URL ou CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY et CLOUDINARY_API_SECRET dans .env.',
            );
        }

        return $this->client = new Cloudinary([
            'cloud' => [
                'cloud_name' => $cloudName,
                'api_key' => $apiKey,
                'api_secret' => $apiSecret,
            ],
        ]);
    }

    private function isConfigured(?string $value): bool
    {
        return $value !== null
            && trim($value) !== ''
            && ! str_contains(strtolower($value), 'your-');
    }
}
