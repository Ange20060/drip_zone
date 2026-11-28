<?php
namespace App\Console\Commands;

use App\Models\StockReservation;
use App\Services\InventoryService;
use Illuminate\Console\Command;

class ExpireReservations extends Command
{
    protected $signature = 'stock:expire-reservations';
    protected $description = 'Libère les réservations de stock expirées';

    public function handle(InventoryService $inventory): int
    {
        $count = 0;
        StockReservation::where('status', 'active')
            ->where('expires_at', '<', now())
            ->each(function ($res) use ($inventory, &$count) {
                $inventory->release($res, 'expired');
                $count++;
            });

        $this->info("{$count} réservation(s) expirée(s) libérée(s).");
        return self::SUCCESS;
    }
}
