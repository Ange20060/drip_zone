<?php

namespace App\Http\Controllers\Api\V1\Control;

use App\Http\Controllers\Controller;
use App\Models\{OrderPayment, PurchaseOrderPayment};
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class FinanceController extends Controller
{
    public function summary(Request $request): JsonResponse
    {
        $range = $request->validate([
            'from' => ['nullable', 'date'],
            'to' => ['nullable', 'date', 'after_or_equal:from'],
        ]);
        $from = $range['from'] ?? now()->startOfMonth()->toDateString();
        $to = $range['to'] ?? today()->toDateString();

        $incoming = OrderPayment::whereDate('paid_at', '>=', $from)->whereDate('paid_at', '<=', $to);
        $outgoing = PurchaseOrderPayment::whereDate('paid_at', '>=', $from)->whereDate('paid_at', '<=', $to);
        $incomingTotal = (int) $incoming->sum('amount_xof');
        $outgoingTotal = (int) $outgoing->sum('amount_xof');

        return response()->json([
            'from' => $from,
            'to' => $to,
            'verified_customer_payments_xof' => $incomingTotal,
            'supplier_payments_xof' => $outgoingTotal,
            'net_cash_flow_xof' => $incomingTotal - $outgoingTotal,
            'verified_customer_payment_count' => $incoming->count(),
            'supplier_payment_count' => $outgoing->count(),
            'note' => 'Les commandes non encaissées et les dépenses hors paiements fournisseurs ne sont pas incluses.',
        ]);
    }
}
