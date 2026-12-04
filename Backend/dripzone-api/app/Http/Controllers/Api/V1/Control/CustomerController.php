<?php

namespace App\Http\Controllers\Api\V1\Control;

use App\Http\Controllers\Controller;
use App\Http\Requests\Control\CustomerRequest;
use App\Http\Resources\Control\CustomerResource;
use App\Models\{AuditLog, Customer};
use Illuminate\Http\Request;

class CustomerController extends Controller
{
    public function index(Request $request)
    {
        $filters = $request->validate([
            'q' => ['nullable', 'string', 'max:100'],
        ]);

        $customers = Customer::query()
            ->withCount('orders')
            ->withMax('orders', 'created_at')
            ->when($filters['q'] ?? null, function ($query, $term) {
                $like = '%' . str_replace(['!', '%', '_'], ['!!', '!%', '!_'], $term) . '%';
                $query->where(fn ($search) => $search
                    ->whereRaw("LOWER(name) LIKE LOWER(?) ESCAPE '!'", [$like])
                    ->orWhereRaw("LOWER(phone) LIKE LOWER(?) ESCAPE '!'", [$like])
                    ->orWhereRaw("LOWER(email) LIKE LOWER(?) ESCAPE '!'", [$like]));
            })
            ->orderByDesc('orders_max_created_at')
            ->orderBy('name')
            ->paginate(30)
            ->withQueryString();

        return CustomerResource::collection($customers);
    }

    public function store(CustomerRequest $request): CustomerResource
    {
        $customer = Customer::create($request->validated());
        AuditLog::record('customer.created', $request->user()->id, subject: $customer);

        return new CustomerResource($customer->loadCount('orders'));
    }

    public function show(Customer $customer): CustomerResource
    {
        return new CustomerResource($customer
            ->load(['orders.items', 'orders.statusHistory.user'])
            ->loadCount('orders')
            ->loadMax('orders', 'created_at'));
    }

    public function update(CustomerRequest $request, Customer $customer): CustomerResource
    {
        $customer->update($request->validated());
        AuditLog::record('customer.updated', $request->user()->id, subject: $customer);

        return new CustomerResource($customer->loadCount('orders')->loadMax('orders', 'created_at'));
    }
}
