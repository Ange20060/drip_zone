<?php
namespace App\Exceptions;

use RuntimeException;

class InsufficientStockException extends RuntimeException
{
    public function __construct(public readonly int $variantId, public readonly int $requested, public readonly int $available)
    {
        parent::__construct("Stock insuffisant pour la variante #{$variantId} : demandé {$requested}, disponible {$available}.");
    }
}
