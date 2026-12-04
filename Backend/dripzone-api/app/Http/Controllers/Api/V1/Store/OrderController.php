<?php

namespace App\Http\Controllers\Api\V1\Store;

use App\Http\Controllers\Controller;
use App\Http\Requests\Store\StoreOrderRequest;
use App\Http\Resources\Store\StoreOrderResource;
use App\Services\OrderService;
use Illuminate\Http\JsonResponse;

class OrderController extends Controller
{
    public function store(StoreOrderRequest $request, OrderService $orders): JsonResponse
    {
        [$order, $created] = $orders->create($request->validated(), 'storefront');

        return (new StoreOrderResource($order))
            ->response()
            ->setStatusCode($created ? 201 : 200);
    }
}
