<?php

return [
    'disk' => env('MEDIA_DISK', 'cloudinary'),
    'public_url' => env('MEDIA_PUBLIC_URL', rtrim(env('APP_URL', 'http://localhost'), '/').'/storage'),
    'min_px' => (int) env('MEDIA_MIN_PX', 300),
    'max_px' => (int) env('MEDIA_MAX_PX', 6000),
    'max_kb' => (int) env('MEDIA_MAX_KB', 8192),
    'quality' => (int) env('MEDIA_QUALITY', 82),
    'sizes' => [
        'lg' => 1600,
        'md' => 800,
        'thumb' => 320,
    ],
];
