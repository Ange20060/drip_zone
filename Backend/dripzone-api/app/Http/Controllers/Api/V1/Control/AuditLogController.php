<?php

namespace App\Http\Controllers\Api\V1\Control;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use Illuminate\Http\Request;

class AuditLogController extends Controller
{
    public function index(Request $request)
    {
        $filters = $request->validate([
            'q' => ['nullable', 'string', 'max:100'],
            'action' => ['nullable', 'string', 'max:100'],
        ]);

        $logs = AuditLog::query()
            ->with('user:id,name')
            ->when($filters['action'] ?? null, fn ($query, $action) => $query->where('action', $action))
            ->when($filters['q'] ?? null, function ($query, $term) {
                $like = '%' . str_replace(['!', '%', '_'], ['!!', '!%', '!_'], $term) . '%';
                $query->where(function ($search) use ($like) {
                    $search->whereRaw("LOWER(action) LIKE LOWER(?) ESCAPE '!'", [$like])
                        ->orWhereRaw("LOWER(subject_type) LIKE LOWER(?) ESCAPE '!'", [$like])
                        ->orWhereHas('user', fn ($user) => $user
                            ->whereRaw("LOWER(name) LIKE LOWER(?) ESCAPE '!'", [$like]));
                });
            })
            ->latest('id')
            ->paginate(30)
            ->withQueryString();

        return response()->json([
            'data' => $logs->getCollection()->map(fn (AuditLog $log) => [
                'id' => $log->id,
                'action' => $log->action,
                'actor' => $log->user?->name ?? 'Système',
                'subject_type' => $log->subject_type ? class_basename($log->subject_type) : null,
                'subject_id' => $log->subject_id,
                'created_at' => $log->created_at,
            ])->values(),
            'meta' => [
                'total' => $logs->total(),
                'current_page' => $logs->currentPage(),
                'last_page' => $logs->lastPage(),
                'per_page' => $logs->perPage(),
            ],
        ]);
    }
}
