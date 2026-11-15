<?php

namespace App\Http\Controllers;

use App\Models\Attendee;
use App\Models\City;
use App\Models\Event;
use App\Models\GuestCategory;
use App\Models\Province;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Collection;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AttendeesTableController extends Controller
{
    /**
     * Display the Attendees Table showing provinces or cities/municipalities
     * with filters for registration status (e.g. no registered guest, invited only, etc.)
     * and guest category breakdown.
     */
    public function index(Request $request): Response|StreamedResponse
    {
        // 1. Resolve Event Context
        $eventIdInput = $request->input('event_id');
        $event = null;
        if ($eventIdInput && $eventIdInput !== 'all') {
            $event = Event::find($eventIdInput);
        } elseif (! $request->has('event_id') || $request->input('event_id') === '') {
            $event = Event::where('status', 'active')->latest()->first() ?? Event::first();
        }

        $allEvents = Event::orderBy('event_date', 'desc')->get(['id', 'title', 'event_date', 'venue', 'status']);

        // 2. Resolve Category Context
        $categoryIdInput = $request->input('category_id');
        $selectedCategory = null;
        if ($categoryIdInput && $categoryIdInput !== 'all') {
            $selectedCategory = GuestCategory::find($categoryIdInput);
        }

        $categories = GuestCategory::where('is_active', true)
            ->orderBy('order')
            ->get(['id', 'name', 'slug', 'scope']);

        // 3. Aggregate Attendee Statistics by City and Province
        $attendeesQuery = Attendee::query();
        if ($event) {
            $attendeesQuery->where('event_id', $event->id);
        }
        if ($selectedCategory) {
            $attendeesQuery->where('category_id', $selectedCategory->id);
        }

        // City level attendance aggregation
        $cityAttendeeStats = (clone $attendeesQuery)
            ->whereNotNull('city_id')
            ->selectRaw("city_id,
                SUM(CASE WHEN status IN ('registered', 'called') THEN 1 ELSE 0 END) as registered_count,
                SUM(CASE WHEN status = 'invited' THEN 1 ELSE 0 END) as invited_count,
                COUNT(*) as total_count")
            ->groupBy('city_id')
            ->get()
            ->keyBy('city_id');

        // Province direct attendance aggregation (provincial level guests, e.g. Governor, PSWDO)
        $provDirectStats = (clone $attendeesQuery)
            ->whereNotNull('province_id')
            ->whereNull('city_id')
            ->selectRaw("province_id,
                SUM(CASE WHEN status IN ('registered', 'called') THEN 1 ELSE 0 END) as registered_count,
                SUM(CASE WHEN status = 'invited' THEN 1 ELSE 0 END) as invited_count,
                COUNT(*) as total_count")
            ->groupBy('province_id')
            ->get()
            ->keyBy('province_id');

        // Province-wide attendance aggregation (all guests in province, including all cities)
        $provWideStats = (clone $attendeesQuery)
            ->whereNotNull('province_id')
            ->selectRaw("province_id,
                SUM(CASE WHEN status IN ('registered', 'called') THEN 1 ELSE 0 END) as registered_count,
                SUM(CASE WHEN status = 'invited' THEN 1 ELSE 0 END) as invited_count,
                COUNT(*) as total_count")
            ->groupBy('province_id')
            ->get()
            ->keyBy('province_id');

        // 4. Compute High-Level Coverage and Turnout Metrics
        $caragaProvinces = Province::where('region_code', 16)->pluck('prov_code')->toArray();
        $caragaCities = City::whereIn('prov_code', $caragaProvinces)->get(['city_code', 'prov_code']);

        $caragaTotalCities = $caragaCities->count();
        $caragaCitiesNoRegistered = 0;
        $caragaCitiesWithRegistered = 0;
        $caragaCitiesInvitedOnly = 0;
        $caragaCitiesZeroAttendees = 0;

        foreach ($caragaCities as $c) {
            $st = $cityAttendeeStats->get($c->city_code);
            $reg = (int) ($st?->registered_count ?? 0);
            $inv = (int) ($st?->invited_count ?? 0);
            $tot = (int) ($st?->total_count ?? 0);

            if ($reg === 0) {
                $caragaCitiesNoRegistered++;
                if ($inv > 0) {
                    $caragaCitiesInvitedOnly++;
                } else {
                    $caragaCitiesZeroAttendees++;
                }
            } else {
                $caragaCitiesWithRegistered++;
            }
        }

        $caragaCityTurnout = $caragaTotalCities > 0
            ? round(($caragaCitiesWithRegistered / $caragaTotalCities) * 100, 1)
            : 0;

        $caragaTotalProvinces = count($caragaProvinces);
        $caragaProvincesNoRegistered = 0;
        $caragaProvincesWithRegistered = 0;

        foreach ($caragaProvinces as $pCode) {
            $dSt = $provDirectStats->get($pCode);
            $wSt = $provWideStats->get($pCode);
            $pReg = $selectedCategory
                ? (int) ($dSt?->registered_count ?? 0)
                : max((int) ($dSt?->registered_count ?? 0), (int) ($wSt?->registered_count ?? 0));

            if ($pReg > 0) {
                $caragaProvincesWithRegistered++;
            } else {
                $caragaProvincesNoRegistered++;
            }
        }

        $nationwideTotalCities = City::count();
        $nationwideCitiesWithRegistered = $cityAttendeeStats->where('registered_count', '>', 0)->count();
        $nationwideCitiesNoRegistered = max(0, $nationwideTotalCities - $nationwideCitiesWithRegistered);

        $nationwideTotalProvinces = Province::count();
        $nationwideProvincesWithRegistered = $provWideStats->where('registered_count', '>', 0)->count();
        $nationwideProvincesNoRegistered = max(0, $nationwideTotalProvinces - $nationwideProvincesWithRegistered);

        $totalRegisteredGuests = (clone $attendeesQuery)->whereIn('status', ['registered', 'called'])->count();
        $totalInvitedGuests = (clone $attendeesQuery)->where('status', 'invited')->count();
        $totalAllAttendees = $totalRegisteredGuests + $totalInvitedGuests;

        $metrics = [
            'caraga_total_cities' => $caragaTotalCities,
            'caraga_cities_no_registered' => $caragaCitiesNoRegistered,
            'caraga_cities_with_registered' => $caragaCitiesWithRegistered,
            'caraga_cities_invited_only' => $caragaCitiesInvitedOnly,
            'caraga_cities_zero_attendees' => $caragaCitiesZeroAttendees,
            'caraga_city_turnout_percent' => $caragaCityTurnout,
            'caraga_total_provinces' => $caragaTotalProvinces,
            'caraga_provinces_no_registered' => $caragaProvincesNoRegistered,
            'caraga_provinces_with_registered' => $caragaProvincesWithRegistered,
            'nationwide_total_cities' => $nationwideTotalCities,
            'nationwide_cities_no_registered' => $nationwideCitiesNoRegistered,
            'nationwide_cities_with_registered' => $nationwideCitiesWithRegistered,
            'nationwide_total_provinces' => $nationwideTotalProvinces,
            'nationwide_provinces_no_registered' => $nationwideProvincesNoRegistered,
            'nationwide_provinces_with_registered' => $nationwideProvincesWithRegistered,
            'total_registered_guests' => $totalRegisteredGuests,
            'total_invited_guests' => $totalInvitedGuests,
            'total_attendees' => $totalAllAttendees,
        ];

        // 5. Filters Parsing
        $scope = $request->input('scope', 'all'); // 'all', 'caraga', 'other'
        $type = $request->input('type', 'all'); // 'all', 'cities', 'provinces'
        $provCodeFilter = $request->input('prov_code');
        $urbanRuralFilter = $request->input('urban_rural', 'all'); // 'all', 'urban', 'rural'
        $is4psFilter = $request->input('is_4ps', 'all'); // 'all', 'yes', 'no'
        $registrationStatus = $request->input('registration_status', 'no_registered'); // 'no_registered', 'invited_unregistered', 'no_attendees', 'with_registered', 'all'
        $search = trim((string) $request->input('search', ''));
        $sortBy = $request->input('sort_by', 'province'); // 'name', 'province', 'type', 'code', 'target_hh', 'registered', 'invited', 'total'
        $sortDir = strtolower($request->input('sort_dir', 'asc')) === 'desc' ? 'desc' : 'asc';
        $perPageInput = $request->input('per_page', 25);
        $perPage = in_array((int) $perPageInput, [15, 25, 50, 100, 200], true) ? (int) $perPageInput : 25;

        // 6. Build Filtered Collection of Items
        $items = collect();

        // 6A. Cities / Municipalities
        if ($type === 'all' || $type === 'cities') {
            $citiesQuery = City::with('province');

            // Regional Scope Filter
            if ($scope === 'caraga') {
                $citiesQuery->whereHas('province', fn ($q) => $q->where('region_code', 16));
            } elseif ($scope === 'other') {
                $citiesQuery->whereHas('province', fn ($q) => $q->where('region_code', '!=', 16));
            }

            // Province filter
            if ($provCodeFilter && $provCodeFilter !== 'all') {
                $citiesQuery->where('prov_code', (int) $provCodeFilter);
            }

            // Urban / Rural filter
            if ($urbanRuralFilter === 'urban') {
                $citiesQuery->where('is_Urban', 1);
            } elseif ($urbanRuralFilter === 'rural') {
                $citiesQuery->where('is_Urban', 0);
            }

            // 4Ps Area filter
            if ($is4psFilter === 'yes') {
                $citiesQuery->where('4p_areas', 1);
            } elseif ($is4psFilter === 'no') {
                $citiesQuery->where('4p_areas', 0);
            }

            // Search filter
            if ($search !== '') {
                $citiesQuery->where(function ($q) use ($search) {
                    $q->where('city_name', 'like', "%{$search}%")
                        ->orWhere('psgc_cty', 'like', "%{$search}%")
                        ->orWhereHas('province', fn ($pq) => $pq->where('prov_name', 'like', "%{$search}%"));
                });
            }

            $cities = $citiesQuery->get();

            foreach ($cities as $city) {
                $st = $cityAttendeeStats->get($city->city_code);
                $regCount = (int) ($st?->registered_count ?? 0);
                $invCount = (int) ($st?->invited_count ?? 0);
                $totCount = (int) ($st?->total_count ?? 0);

                // Registration Status Filtering
                $matchesStatus = match ($registrationStatus) {
                    'no_registered' => $regCount === 0,
                    'invited_unregistered' => $invCount > 0 && $regCount === 0,
                    'no_attendees' => $totCount === 0,
                    'with_registered' => $regCount > 0,
                    'all' => true,
                    default => $regCount === 0,
                };

                if (! $matchesStatus) {
                    continue;
                }

                $statusLabel = 'no_registered';
                if ($regCount > 0) {
                    $statusLabel = 'registered';
                } elseif ($invCount > 0) {
                    $statusLabel = 'invited_only';
                } else {
                    $statusLabel = 'zero_attendees';
                }

                $items->push([
                    'id' => 'city_'.$city->city_code,
                    'type' => 'city',
                    'type_label' => 'City / Municipality',
                    'code' => $city->city_code,
                    'name' => $city->city_name,
                    'province_code' => $city->prov_code,
                    'province_name' => $city->province?->prov_name ?? 'N/A',
                    'region_code' => $city->province?->region_code ?? null,
                    'region_name' => self::getRegionName($city->province?->region_code),
                    'psgc' => $city->psgc_cty,
                    'is_urban' => (bool) $city->is_Urban,
                    'is_4ps' => (bool) $city->{'4p_areas'},
                    'app_target_hh' => $city->app_target_hh ?? 0,
                    'registered_count' => $regCount,
                    'invited_count' => $invCount,
                    'total_count' => $totCount,
                    'registration_status' => $statusLabel,
                ]);
            }
        }

        // 6B. Provinces
        if ($type === 'all' || $type === 'provinces') {
            $provincesQuery = Province::withCount('cities');

            // Regional Scope Filter
            if ($scope === 'caraga') {
                $provincesQuery->where('region_code', 16);
            } elseif ($scope === 'other') {
                $provincesQuery->where('region_code', '!=', 16);
            }

            // Province filter
            if ($provCodeFilter && $provCodeFilter !== 'all') {
                $provincesQuery->where('prov_code', (int) $provCodeFilter);
            }

            // Search filter
            if ($search !== '') {
                $provincesQuery->where(function ($q) use ($search) {
                    $q->where('prov_name', 'like', "%{$search}%")
                        ->orWhere('psgc_prv', 'like', "%{$search}%");
                });
            }

            $provinces = $provincesQuery->get();

            foreach ($provinces as $prov) {
                $dSt = $provDirectStats->get($prov->prov_code);
                $wSt = $provWideStats->get($prov->prov_code);

                $directReg = (int) ($dSt?->registered_count ?? 0);
                $directInv = (int) ($dSt?->invited_count ?? 0);
                $directTot = (int) ($dSt?->total_count ?? 0);

                $wideReg = (int) ($wSt?->registered_count ?? 0);
                $wideInv = (int) ($wSt?->invited_count ?? 0);
                $wideTot = (int) ($wSt?->total_count ?? 0);

                // For category-specific view, focus on direct provincial attendees for that category.
                // For general overview, evaluate direct provincial guests.
                $regCount = $directReg;
                $invCount = $directInv;
                $totCount = $directTot;

                $matchesStatus = match ($registrationStatus) {
                    'no_registered' => $regCount === 0,
                    'invited_unregistered' => $invCount > 0 && $regCount === 0,
                    'no_attendees' => $totCount === 0,
                    'with_registered' => $regCount > 0,
                    'all' => true,
                    default => $regCount === 0,
                };

                if (! $matchesStatus) {
                    continue;
                }

                $statusLabel = 'no_registered';
                if ($regCount > 0) {
                    $statusLabel = 'registered';
                } elseif ($invCount > 0) {
                    $statusLabel = 'invited_only';
                } else {
                    $statusLabel = 'zero_attendees';
                }

                $items->push([
                    'id' => 'prov_'.$prov->prov_code,
                    'type' => 'province',
                    'type_label' => 'Province',
                    'code' => $prov->prov_code,
                    'name' => $prov->prov_name,
                    'province_code' => $prov->prov_code,
                    'province_name' => $prov->prov_name,
                    'region_code' => $prov->region_code,
                    'region_name' => self::getRegionName($prov->region_code),
                    'psgc' => $prov->psgc_prv,
                    'is_urban' => false,
                    'is_4ps' => true,
                    'app_target_hh' => 0,
                    'total_cities' => $prov->cities_count ?? 0,
                    'registered_count' => $regCount,
                    'invited_count' => $invCount,
                    'total_count' => $totCount,
                    'prov_direct_registered' => $directReg,
                    'prov_direct_invited' => $directInv,
                    'prov_wide_registered' => $wideReg,
                    'prov_wide_invited' => $wideInv,
                    'registration_status' => $statusLabel,
                ]);
            }
        }

        // 7. Sorting
        $items = $items->sort(function ($a, $b) use ($sortBy, $sortDir) {
            $res = 0;
            switch ($sortBy) {
                case 'name':
                    $res = strcasecmp($a['name'], $b['name']);
                    break;
                case 'province':
                    $res = strcasecmp($a['province_name'], $b['province_name']);
                    if ($res === 0) {
                        $res = strcasecmp($a['name'], $b['name']);
                    }
                    break;
                case 'type':
                    $res = strcasecmp($a['type'], $b['type']);
                    if ($res === 0) {
                        $res = strcasecmp($a['name'], $b['name']);
                    }
                    break;
                case 'code':
                    $res = $a['code'] <=> $b['code'];
                    break;
                case 'target_hh':
                    $res = ($a['app_target_hh'] ?? 0) <=> ($b['app_target_hh'] ?? 0);
                    break;
                case 'registered':
                    $res = ($a['registered_count'] ?? 0) <=> ($b['registered_count'] ?? 0);
                    break;
                case 'invited':
                    $res = ($a['invited_count'] ?? 0) <=> ($b['invited_count'] ?? 0);
                    break;
                case 'total':
                    $res = ($a['total_count'] ?? 0) <=> ($b['total_count'] ?? 0);
                    break;
                default:
                    $res = strcasecmp($a['province_name'], $b['province_name']);
                    if ($res === 0) {
                        $res = strcasecmp($a['name'], $b['name']);
                    }
                    break;
            }

            return $sortDir === 'desc' ? -$res : $res;
        })->values();

        // 8. Stream CSV Export if requested
        if ($request->input('export') === 'csv') {
            return $this->exportCsv($items, $event, $selectedCategory, $registrationStatus);
        }

        // 9. Manual Pagination of the Collection
        $page = LengthAwarePaginator::resolveCurrentPage();
        $totalItems = $items->count();
        $slicedItems = $items->slice(($page - 1) * $perPage, $perPage)->values();

        $paginated = new LengthAwarePaginator(
            $slicedItems,
            $totalItems,
            $perPage,
            $page,
            [
                'path' => LengthAwarePaginator::resolveCurrentPath(),
                'query' => $request->query(),
            ]
        );

        // 10. Dropdown choices for filter selects
        $provincesList = Province::orderBy('prov_name')
            ->get(['prov_code', 'prov_name', 'region_code'])
            ->map(function ($p) {
                return [
                    'prov_code' => $p->prov_code,
                    'prov_name' => $p->prov_name,
                    'region_code' => $p->region_code,
                    'is_caraga' => $p->region_code === 16,
                ];
            });

        return Inertia::render('attendees/table', [
            'event' => $event,
            'events' => $allEvents,
            'categories' => $categories,
            'unrepresented' => $paginated,
            'metrics' => $metrics,
            'provinces' => $provincesList,
            'filters' => [
                'event_id' => $eventIdInput ?? ($event?->id ? (string) $event->id : ''),
                'scope' => $scope,
                'type' => $type,
                'prov_code' => $provCodeFilter ?? '',
                'urban_rural' => $urbanRuralFilter,
                'is_4ps' => $is4psFilter,
                'registration_status' => $registrationStatus,
                'category_id' => $categoryIdInput ?? '',
                'search' => $search,
                'sort_by' => $sortBy,
                'sort_dir' => $sortDir,
                'per_page' => $perPage,
            ],
        ]);
    }

    /**
     * Export the filtered LGU dataset as a CSV file.
     */
    private function exportCsv(
        Collection $items,
        ?Event $event,
        ?GuestCategory $category,
        string $registrationStatus
    ): StreamedResponse {
        $filename = 'attendees-table-'.now()->format('Y-m-d_His').'.csv';

        return response()->streamDownload(function () use ($items, $event, $category, $registrationStatus) {
            $handle = fopen('php://output', 'w');

            // BOM for UTF-8 in Excel
            fprintf($handle, chr(0xEF).chr(0xBB).chr(0xBF));

            // Formal Government Header info
            fputcsv($handle, ['DEPARTMENT OF SOCIAL WELFARE AND DEVELOPMENT']);
            fputcsv($handle, ['PANTAWID PAMILYANG PILIPINO PROGRAM (4PS)']);
            fputcsv($handle, ['ALAYON CONNECT: POWERING PROGRESS']);
            fputcsv($handle, ['LGU ATTENDANCE & REGISTRATION STATUS REPORT']);
            fputcsv($handle, ['Event:', $event?->title ?? 'All Events']);
            fputcsv($handle, ['Category Filter:', $category?->name ?? 'All Categories']);
            fputcsv($handle, ['Registration Filter:', self::formatRegistrationFilterLabel($registrationStatus)]);
            fputcsv($handle, ['Generated At:', now()->toDayDateTimeString()]);
            fputcsv($handle, ['Total Records:', $items->count()]);
            fputcsv($handle, []);

            // Column Headings
            fputcsv($handle, [
                'No.',
                'Entity Type',
                'Name',
                'Province',
                'Region',
                'PSGC Code',
                '4Ps Program Area',
                'Classification',
                'Registered Guests',
                'Invited Guests',
                'Total Guests',
                'Registration Status',
            ]);

            $index = 1;
            foreach ($items as $item) {
                fputcsv($handle, [
                    $index++,
                    $item['type_label'],
                    $item['name'],
                    $item['province_name'],
                    $item['region_name'],
                    $item['psgc'] ?? 'N/A',
                    $item['is_4ps'] ? '4Ps Area' : 'Non-4Ps',
                    $item['is_urban'] ? 'Urban' : 'Rural',
                    $item['registered_count'] ?? 0,
                    $item['invited_count'] ?? 0,
                    $item['total_count'] ?? 0,
                    self::formatStatusLabel($item['registration_status'] ?? ''),
                ]);
            }

            fclose($handle);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Content-Disposition' => "attachment; filename=\"{$filename}\"",
        ]);
    }

    /**
     * Helper to humanize registration filter labels.
     */
    private static function formatRegistrationFilterLabel(string $status): string
    {
        return match ($status) {
            'no_registered' => 'No Registered Guest (Zero Registered/Called)',
            'invited_unregistered' => 'Invited Only (Pending Check-in)',
            'no_attendees' => 'Zero Attendees at All (No Invited / No Registered)',
            'with_registered' => 'With Registered Guest',
            'all' => 'All LGUs (Master List)',
            default => 'No Registered Guest',
        };
    }

    /**
     * Helper to humanize item status label.
     */
    private static function formatStatusLabel(string $status): string
    {
        return match ($status) {
            'registered' => 'Registered',
            'invited_only' => 'Invited Only (Pending Check-in)',
            'zero_attendees' => 'Zero Attendees',
            default => 'No Registered Guest',
        };
    }

    /**
     * Map region codes to official friendly names.
     */
    private static function getRegionName(?int $regionCode): string
    {
        return match ($regionCode) {
            16 => 'Region XIII (Caraga)',
            1 => 'Region I (Ilocos Region)',
            2 => 'Region II (Cagayan Valley)',
            3 => 'Region III (Central Luzon)',
            4 => 'Region IV-A (CALABARZON)',
            17 => 'MIMAROPA Region',
            5 => 'Region V (Bicol Region)',
            6 => 'Region VI (Western Visayas)',
            7 => 'Region VII (Central Visayas)',
            8 => 'Region VIII (Eastern Visayas)',
            9 => 'Region IX (Zamboanga Peninsula)',
            10 => 'Region X (Northern Mindanao)',
            11 => 'Region XI (Davao Region)',
            12 => 'Region XII (SOCCSKSARGEN)',
            13 => 'National Capital Region (NCR)',
            14 => 'Cordillera Administrative Region (CAR)',
            15 => 'Bangsamoro (BARMM)',
            default => $regionCode ? "Region {$regionCode}" : 'Unknown Region',
        };
    }
}
