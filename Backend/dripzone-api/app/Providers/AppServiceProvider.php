<?php

namespace App\Providers;

use Illuminate\Support\ServiceProvider;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\{Gate, RateLimiter};

class AppServiceProvider extends ServiceProvider
{
  /**
   * Register any application services.
   */
  public function register(): void
  {
    //
  }

  /**
   * Bootstrap any application services.
   */


  public function boot(): void
  {
    // 5 tentatives/minute par couple email + IP
    RateLimiter::for('login', fn(Request $r) =>
    Limit::perMinute(5)->by(strtolower((string) $r->input('email')) . '|' . $r->ip()));

    RateLimiter::for('api', fn(Request $r) =>
    Limit::perMinute(60)->by($r->user()?->id ?: $r->ip()));

    RateLimiter::for('uploads', fn(Request $r) =>
    Limit::perMinute(10)->by($r->user()?->id ?: $r->ip()));

    // Le propriétaire passe toutes les policies ; les futurs rôles seront
    // contrôlés policy par policy.
    Gate::before(fn($user) => $user->isOwner() ? true : null);
  }
}
