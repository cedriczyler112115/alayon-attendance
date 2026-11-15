import { Head, Link, router } from '@inertiajs/react';
import {
    AlertCircle,
    ArrowDown,
    ArrowUp,
    ArrowUpDown,
    Building2,
    Calendar,
    Check,
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    Clock,
    Download,
    ExternalLink,
    Filter,
    Landmark,
    Layers,
    MapPin,
    MapPinOff,
    Plus,
    Printer,
    RotateCcw,
    Search,
    ShieldAlert,
    SlidersHorizontal,
    Table as TableIcon,
    UserCheck,
    UserMinus,
    Users,
    UserX,
    X,
} from 'lucide-react';
import { useCallback, useId, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import type { EventItem } from '@/types';

export interface UnrepresentedItem {
    id: string;
    type: 'city' | 'province';
    type_label: string;
    code: number;
    name: string;
    province_code: number;
    province_name: string;
    region_code: number | null;
    region_name: string;
    psgc: string | null;
    is_urban: boolean;
    is_4ps: boolean;
    app_target_hh: number;
    total_cities?: number;
    registered_count: number;
    invited_count: number;
    total_count: number;
    registration_status: 'registered' | 'invited_only' | 'no_registered' | 'zero_attendees';
    prov_direct_registered?: number;
    prov_direct_invited?: number;
    prov_wide_registered?: number;
    prov_wide_invited?: number;
}

export interface AttendeesTableMetrics {
    caraga_total_cities: number;
    caraga_cities_no_registered: number;
    caraga_cities_with_registered: number;
    caraga_cities_invited_only: number;
    caraga_cities_zero_attendees: number;
    caraga_city_turnout_percent: number;
    caraga_total_provinces: number;
    caraga_provinces_no_registered: number;
    caraga_provinces_with_registered: number;
    nationwide_total_cities: number;
    nationwide_cities_no_registered: number;
    nationwide_cities_with_registered: number;
    nationwide_total_provinces: number;
    nationwide_provinces_no_registered: number;
    nationwide_provinces_with_registered: number;
    total_registered_guests: number;
    total_invited_guests: number;
    total_attendees: number;
}

export interface ProvinceOption {
    prov_code: number;
    prov_name: string;
    region_code: number;
    is_caraga: boolean;
}

export interface GuestCategoryOption {
    id: number;
    name: string;
    slug: string;
    scope: string;
}

export interface AttendeesTableFilters {
    event_id: string;
    scope: 'all' | 'caraga' | 'other';
    type: 'all' | 'cities' | 'provinces';
    prov_code: string;
    urban_rural: 'all' | 'urban' | 'rural';
    is_4ps: 'all' | 'yes' | 'no';
    registration_status: 'no_registered' | 'invited_unregistered' | 'no_attendees' | 'with_registered' | 'all';
    category_id: string;
    search: string;
    sort_by: string;
    sort_dir: string;
    per_page: number;
}

interface PaginationProps {
    data: UnrepresentedItem[];
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    from: number | null;
    to: number | null;
    links: { url: string | null; label: string; active: boolean }[];
}

interface Props {
    event: EventItem | null;
    events: { id: number; title: string; event_date: string; venue?: string; status?: string }[];
    categories: GuestCategoryOption[];
    unrepresented: PaginationProps;
    metrics: AttendeesTableMetrics;
    provinces: ProvinceOption[];
    filters: AttendeesTableFilters;
}

export default function AttendeesTablePage({
    event,
    events = [],
    categories = [],
    unrepresented,
    metrics,
    provinces = [],
    filters,
}: Props) {
    const scopeId = useId();
    const typeId = useId();
    const provId = useId();
    const categorySelectId = useId();
    const eventSelectId = useId();
    const is4psId = useId();
    const urbanRuralId = useId();
    const perPageId = useId();

    const [searchInput, setSearchInput] = useState(filters.search || '');

    // Execute server-side navigation with updated query parameters
    const applyFilters = useCallback(
        (updated: Partial<AttendeesTableFilters>) => {
            const query: Record<string, string | number> = {
                event_id: filters.event_id,
                scope: filters.scope,
                type: filters.type,
                prov_code: filters.prov_code,
                urban_rural: filters.urban_rural,
                is_4ps: filters.is_4ps,
                registration_status: filters.registration_status,
                category_id: filters.category_id,
                search: filters.search,
                sort_by: filters.sort_by,
                sort_dir: filters.sort_dir,
                per_page: filters.per_page,
                ...updated,
            };

            // Remove empty keys to keep URL clean
            Object.keys(query).forEach((key) => {
                if (query[key] === '' || query[key] === null || query[key] === undefined) {
                    delete query[key];
                }
            });

            router.get('/attendees-table', query, {
                preserveState: true,
                preserveScroll: true,
                replace: true,
            });
        },
        [filters]
    );

    // Search submit handler
    const handleSearchSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        applyFilters({ search: searchInput });
    };

    // Reset all filters to default
    const handleResetFilters = () => {
        setSearchInput('');
        router.get(
            '/attendees-table',
            {
                event_id: event?.id ? String(event.id) : '',
                scope: 'caraga',
                registration_status: 'no_registered',
            },
            {
                preserveState: true,
                preserveScroll: true,
                replace: true,
            }
        );
    };

    // Toggle sorting direction or change sort column
    const handleSort = (column: string) => {
        if (filters.sort_by === column) {
            applyFilters({
                sort_dir: filters.sort_dir === 'asc' ? 'desc' : 'asc',
            });
        } else {
            applyFilters({
                sort_by: column,
                sort_dir: 'asc',
            });
        }
    };

    // Trigger CSV Export download
    const handleExportCsv = () => {
        const queryParams = new URLSearchParams();
        if (filters.event_id) queryParams.set('event_id', filters.event_id);
        if (filters.scope) queryParams.set('scope', filters.scope);
        if (filters.type) queryParams.set('type', filters.type);
        if (filters.prov_code) queryParams.set('prov_code', filters.prov_code);
        if (filters.urban_rural) queryParams.set('urban_rural', filters.urban_rural);
        if (filters.is_4ps) queryParams.set('is_4ps', filters.is_4ps);
        if (filters.registration_status) queryParams.set('registration_status', filters.registration_status);
        if (filters.category_id) queryParams.set('category_id', filters.category_id);
        if (filters.search) queryParams.set('search', filters.search);
        if (filters.sort_by) queryParams.set('sort_by', filters.sort_by);
        if (filters.sort_dir) queryParams.set('sort_dir', filters.sort_dir);
        queryParams.set('export', 'csv');

        window.location.href = `/attendees-table?${queryParams.toString()}`;
    };

    // Print table handler
    const handlePrint = () => {
        window.print();
    };

    const hasActiveFilters =
        filters.scope !== 'all' ||
        filters.type !== 'all' ||
        Boolean(filters.prov_code) ||
        filters.urban_rural !== 'all' ||
        filters.is_4ps !== 'all' ||
        filters.registration_status !== 'no_registered' ||
        Boolean(filters.category_id) ||
        Boolean(filters.search);

    const activeCategory = categories.find((c) => String(c.id) === String(filters.category_id));

    return (
        <>
            <Head title="Attendees Table - LGU Attendance & Unregistered Guests" />

            <div className="space-y-6 p-4 sm:p-6 lg:p-8">
                {/* Formal Print-Only Document Header */}
                <div className="hidden text-center print:block print:pb-4 print:border-b-2 print:border-neutral-900">
                    <p className="text-xs uppercase tracking-widest text-neutral-600">
                        Republic of the Philippines
                    </p>
                    <p className="text-sm font-bold uppercase tracking-wider text-neutral-900">
                        Department of Social Welfare and Development
                    </p>
                    <p className="text-xs font-semibold text-neutral-700">
                        Pantawid Pamilyang Pilipino Program
                    </p>
                    <p className="text-xs italic text-neutral-600">
                        Alayon connect: powering progress
                    </p>
                    <h1 className="mt-3 text-lg font-black tracking-wide uppercase text-neutral-950">
                        LGU Attendance &amp; Registration Status Table
                    </h1>
                    <p className="text-xs text-neutral-600">
                        Scope: {filters.scope === 'caraga' ? 'Caraga Region (Region XIII)' : filters.scope === 'other' ? 'Other Regions' : 'Nationwide'} &bull;{' '}
                        Category: {activeCategory ? activeCategory.name : 'All Categories'} &bull;{' '}
                        Filter: {filters.registration_status === 'no_registered' ? 'No Registered Guest' : filters.registration_status === 'invited_unregistered' ? 'Invited Only (Pending Check-in)' : filters.registration_status === 'no_attendees' ? 'Zero Attendees' : filters.registration_status === 'with_registered' ? 'With Registered Guest' : 'All Records'} &bull;{' '}
                        Event: {event?.title ?? 'Active Assembly'} &bull; Printed: {new Date().toLocaleString()}
                    </p>
                </div>

                {/* Interactive Screen Header */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between print:hidden">
                    <div className="space-y-1">
                        <div className="flex items-center gap-2">
                            <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary dark:bg-primary/20">
                                <TableIcon className="size-5" />
                            </span>
                            <div>
                                <h1 className="text-2xl font-black tracking-tight sm:text-3xl">
                                    Attendees Table
                                </h1>
                                <p className="text-xs text-muted-foreground sm:text-sm">
                                    Track LGUs with No Registered Guests, Invited Attendees, and Turnout Progress
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Top Action Toolbar */}
                    <div className="flex flex-wrap items-center gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={handleExportCsv}
                            className="gap-1.5 text-xs font-semibold shadow-xs"
                            title="Export filtered LGU list to CSV"
                        >
                            <Download className="size-4" />
                            <span>Export CSV</span>
                        </Button>

                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={handlePrint}
                            className="gap-1.5 text-xs font-semibold shadow-xs"
                            title="Print LGU report"
                        >
                            <Printer className="size-4" />
                            <span>Print Table</span>
                        </Button>

                        <Link href="/attendees">
                            <Button
                                type="button"
                                size="sm"
                                className="gap-1.5 bg-emerald-600 font-bold text-white shadow-md shadow-emerald-600/20 hover:bg-emerald-700"
                            >
                                <Plus className="size-4" />
                                <span>Register Guest</span>
                            </Button>
                        </Link>
                    </div>
                </div>

                {/* Registration Status Quick-Filter Tabs */}
                <div className="flex flex-wrap items-center gap-2 border-b border-border/60 pb-3 print:hidden">
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground mr-1 flex items-center gap-1">
                        <Filter className="size-3.5" /> Status:
                    </span>

                    {/* Pill 1: No Registered Guest */}
                    <button
                        type="button"
                        onClick={() => applyFilters({ registration_status: 'no_registered' })}
                        className={cn(
                            'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-all shadow-xs',
                            filters.registration_status === 'no_registered'
                                ? 'bg-rose-600 text-white shadow-rose-600/25 ring-2 ring-rose-600/30'
                                : 'bg-muted/70 text-foreground/80 hover:bg-muted hover:text-foreground'
                        )}
                    >
                        <UserMinus className="size-3.5" />
                        <span>No Registered Guest</span>
                        <Badge
                            variant="outline"
                            className={cn(
                                'ml-1 px-1.5 py-0 text-[10px] font-black',
                                filters.registration_status === 'no_registered'
                                    ? 'border-white/30 bg-white/20 text-white'
                                    : 'border-border bg-background text-muted-foreground'
                            )}
                        >
                            {filters.scope === 'caraga'
                                ? metrics.caraga_cities_no_registered
                                : metrics.nationwide_cities_no_registered}
                        </Badge>
                    </button>

                    {/* Pill 2: Invited Only (Pending) */}
                    <button
                        type="button"
                        onClick={() => applyFilters({ registration_status: 'invited_unregistered' })}
                        className={cn(
                            'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-all shadow-xs',
                            filters.registration_status === 'invited_unregistered'
                                ? 'bg-amber-600 text-white shadow-amber-600/25 ring-2 ring-amber-600/30'
                                : 'bg-muted/70 text-foreground/80 hover:bg-muted hover:text-foreground'
                        )}
                    >
                        <Clock className="size-3.5" />
                        <span>Invited Only (Pending Check-in)</span>
                        <Badge
                            variant="outline"
                            className={cn(
                                'ml-1 px-1.5 py-0 text-[10px] font-black',
                                filters.registration_status === 'invited_unregistered'
                                    ? 'border-white/30 bg-white/20 text-white'
                                    : 'border-border bg-background text-muted-foreground'
                            )}
                        >
                            {metrics.caraga_cities_invited_only}
                        </Badge>
                    </button>

                    {/* Pill 3: Zero Attendees at All */}
                    <button
                        type="button"
                        onClick={() => applyFilters({ registration_status: 'no_attendees' })}
                        className={cn(
                            'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-all shadow-xs',
                            filters.registration_status === 'no_attendees'
                                ? 'bg-slate-700 text-white shadow-slate-700/25 ring-2 ring-slate-700/30 dark:bg-slate-600'
                                : 'bg-muted/70 text-foreground/80 hover:bg-muted hover:text-foreground'
                        )}
                    >
                        <UserX className="size-3.5" />
                        <span>Zero Attendees (No Record)</span>
                        <Badge
                            variant="outline"
                            className={cn(
                                'ml-1 px-1.5 py-0 text-[10px] font-black',
                                filters.registration_status === 'no_attendees'
                                    ? 'border-white/30 bg-white/20 text-white'
                                    : 'border-border bg-background text-muted-foreground'
                            )}
                        >
                            {metrics.caraga_cities_zero_attendees}
                        </Badge>
                    </button>

                    {/* Pill 4: With Registered Guest */}
                    <button
                        type="button"
                        onClick={() => applyFilters({ registration_status: 'with_registered' })}
                        className={cn(
                            'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-all shadow-xs',
                            filters.registration_status === 'with_registered'
                                ? 'bg-emerald-600 text-white shadow-emerald-600/25 ring-2 ring-emerald-600/30'
                                : 'bg-muted/70 text-foreground/80 hover:bg-muted hover:text-foreground'
                        )}
                    >
                        <UserCheck className="size-3.5" />
                        <span>With Registered Guest</span>
                        <Badge
                            variant="outline"
                            className={cn(
                                'ml-1 px-1.5 py-0 text-[10px] font-black',
                                filters.registration_status === 'with_registered'
                                    ? 'border-white/30 bg-white/20 text-white'
                                    : 'border-border bg-background text-muted-foreground'
                            )}
                        >
                            {metrics.caraga_cities_with_registered}
                        </Badge>
                    </button>

                    {/* Pill 5: All LGUs */}
                    <button
                        type="button"
                        onClick={() => applyFilters({ registration_status: 'all' })}
                        className={cn(
                            'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-all shadow-xs',
                            filters.registration_status === 'all'
                                ? 'bg-primary text-primary-foreground shadow-primary/25 ring-2 ring-primary/30'
                                : 'bg-muted/70 text-foreground/80 hover:bg-muted hover:text-foreground'
                        )}
                    >
                        <Layers className="size-3.5" />
                        <span>All LGUs (Master List)</span>
                    </button>
                </div>

                {/* Key Geographic Coverage & Registration Metrics */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 print:hidden">
                    {/* Metric 1: LGUs with No Registered Guest */}
                    <Card className="border-border/60 bg-card/60 backdrop-blur-xs transition-shadow hover:shadow-md">
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                                No Registered Guest
                            </CardTitle>
                            <UserMinus className="size-4 text-rose-500" />
                        </CardHeader>
                        <CardContent className="space-y-1.5">
                            <div className="flex items-baseline justify-between">
                                <span className="text-3xl font-black text-rose-600 dark:text-rose-400">
                                    {metrics.caraga_cities_no_registered}
                                </span>
                                <Badge
                                    variant="outline"
                                    className="gap-1 border-rose-500/30 bg-rose-500/10 text-xs font-bold text-rose-700 dark:text-rose-400"
                                >
                                    <span>{metrics.caraga_total_cities - metrics.caraga_cities_no_registered} of {metrics.caraga_total_cities} registered</span>
                                </Badge>
                            </div>
                            <p className="text-xs text-muted-foreground">
                                Caraga cities/municipalities with 0 registered attendees
                            </p>
                        </CardContent>
                    </Card>

                    {/* Metric 2: Invited but Pending Registration */}
                    <Card className="border-border/60 bg-card/60 backdrop-blur-xs transition-shadow hover:shadow-md">
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                                Invited (Pending Check-in)
                            </CardTitle>
                            <Clock className="size-4 text-amber-500" />
                        </CardHeader>
                        <CardContent className="space-y-1.5">
                            <div className="flex items-baseline justify-between">
                                <span className="text-3xl font-black text-amber-600 dark:text-amber-400">
                                    {metrics.caraga_cities_invited_only}
                                </span>
                                <Badge
                                    variant="outline"
                                    className="border-amber-500/30 bg-amber-500/10 text-xs font-bold text-amber-700 dark:text-amber-400"
                                >
                                    <span>{metrics.total_invited_guests} Invited Total</span>
                                </Badge>
                            </div>
                            <p className="text-xs text-muted-foreground">
                                LGUs with invited guests awaiting registration arrival
                            </p>
                        </CardContent>
                    </Card>

                    {/* Metric 3: With Registered Guest (Turnout) */}
                    <Card className="border-border/60 bg-card/60 backdrop-blur-xs transition-shadow hover:shadow-md">
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                                With Registered Guest
                            </CardTitle>
                            <UserCheck className="size-4 text-emerald-500" />
                        </CardHeader>
                        <CardContent className="space-y-1.5">
                            <div className="flex items-baseline justify-between">
                                <span className="text-3xl font-black text-emerald-600 dark:text-emerald-400">
                                    {metrics.caraga_cities_with_registered}
                                </span>
                                <Badge
                                    variant="outline"
                                    className="border-emerald-500/30 bg-emerald-500/10 text-xs font-bold text-emerald-700 dark:text-emerald-400"
                                >
                                    <Check className="size-3" />
                                    <span>{metrics.caraga_city_turnout_percent}% Turnout</span>
                                </Badge>
                            </div>
                            <p className="text-xs text-muted-foreground">
                                Caraga LGUs with verified registered attendance
                            </p>
                        </CardContent>
                    </Card>

                    {/* Metric 4: Total Attendees in Context */}
                    <Card className="border-border/60 bg-card/60 backdrop-blur-xs transition-shadow hover:shadow-md">
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                                Guest Registry Summary
                            </CardTitle>
                            <Users className="size-4 text-indigo-500" />
                        </CardHeader>
                        <CardContent className="space-y-1.5">
                            <div className="flex items-baseline justify-between">
                                <span className="text-3xl font-black text-primary">
                                    {metrics.total_attendees}
                                </span>
                                <Badge
                                    variant="outline"
                                    className="border-primary/30 bg-primary/10 text-xs font-bold text-primary"
                                >
                                    <span>{metrics.total_registered_guests} Checked In</span>
                                </Badge>
                            </div>
                            <p className="text-xs text-muted-foreground truncate">
                                {event?.title ?? 'Active Assembly'}
                            </p>
                        </CardContent>
                    </Card>
                </div>

                {/* Comprehensive Multi-Filter Bar */}
                <Card className="border-border/60 shadow-xs print:hidden">
                    <CardHeader className="p-4 pb-3">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <div className="flex items-center gap-2 text-sm font-bold tracking-tight">
                                <SlidersHorizontal className="size-4 text-primary" />
                                <span>Filtering &amp; Query Controls</span>
                                {hasActiveFilters && (
                                    <Badge variant="secondary" className="text-[11px] font-bold">
                                        Filters Active
                                    </Badge>
                                )}
                            </div>

                            {/* Reset Button */}
                            {hasActiveFilters && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={handleResetFilters}
                                    className="h-8 gap-1.5 text-xs text-muted-foreground hover:text-foreground"
                                >
                                    <RotateCcw className="size-3.5" />
                                    <span>Reset Filters</span>
                                </Button>
                            )}
                        </div>
                    </CardHeader>

                    <CardContent className="p-4 pt-0">
                        {/* Scope Quick Tabs */}
                        <div className="mb-4 flex flex-wrap items-center gap-2">
                            <span className="text-xs font-bold text-muted-foreground mr-1">Region Scope:</span>
                            <Button
                                type="button"
                                size="sm"
                                variant={filters.scope === 'caraga' ? 'default' : 'outline'}
                                onClick={() => applyFilters({ scope: 'caraga' })}
                                className="h-7 text-xs font-semibold"
                            >
                                <span>Caraga Region XIII (Host)</span>
                            </Button>

                            <Button
                                type="button"
                                size="sm"
                                variant={filters.scope === 'all' ? 'default' : 'outline'}
                                onClick={() => applyFilters({ scope: 'all' })}
                                className="h-7 text-xs font-semibold"
                            >
                                <span>Nationwide (All Regions)</span>
                            </Button>

                            <Button
                                type="button"
                                size="sm"
                                variant={filters.scope === 'other' ? 'default' : 'outline'}
                                onClick={() => applyFilters({ scope: 'other' })}
                                className="h-7 text-xs font-semibold"
                            >
                                <span>Other Regions</span>
                            </Button>
                        </div>

                        {/* Search & Select Grid */}
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6">
                            {/* Filter 1: Guest Category */}
                            <div className="space-y-1">
                                <label
                                    htmlFor={categorySelectId}
                                    className="text-xs font-bold text-muted-foreground"
                                >
                                    Guest Category
                                </label>
                                <select
                                    id={categorySelectId}
                                    value={filters.category_id || ''}
                                    onChange={(e) => applyFilters({ category_id: e.target.value })}
                                    className="h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                                >
                                    <option value="">All Guest Categories</option>
                                    {categories.map((c) => (
                                        <option key={c.id} value={c.id}>
                                            {c.name} ({c.scope})
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {/* Filter 2: Entity Type */}
                            <div className="space-y-1">
                                <label
                                    htmlFor={typeId}
                                    className="text-xs font-bold text-muted-foreground"
                                >
                                    Entity Type
                                </label>
                                <select
                                    id={typeId}
                                    value={filters.type}
                                    onChange={(e) =>
                                        applyFilters({
                                            type: e.target.value as 'all' | 'cities' | 'provinces',
                                        })
                                    }
                                    className="h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                                >
                                    <option value="all">All LGUs (Provinces &amp; Cities)</option>
                                    <option value="cities">Cities &amp; Municipalities Only</option>
                                    <option value="provinces">Provinces Only</option>
                                </select>
                            </div>

                            {/* Filter 3: Province */}
                            <div className="space-y-1">
                                <label
                                    htmlFor={provId}
                                    className="text-xs font-bold text-muted-foreground"
                                >
                                    Specific Province
                                </label>
                                <select
                                    id={provId}
                                    value={filters.prov_code}
                                    onChange={(e) => applyFilters({ prov_code: e.target.value })}
                                    className="h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                                >
                                    <option value="">All Provinces</option>
                                    <optgroup label="Caraga Region XIII">
                                        {provinces
                                            .filter((p) => p.is_caraga)
                                            .map((p) => (
                                                <option key={p.prov_code} value={p.prov_code}>
                                                    {p.prov_name}
                                                </option>
                                            ))}
                                    </optgroup>
                                    <optgroup label="Other Provinces">
                                        {provinces
                                            .filter((p) => !p.is_caraga)
                                            .map((p) => (
                                                <option key={p.prov_code} value={p.prov_code}>
                                                    {p.prov_name}
                                                </option>
                                            ))}
                                    </optgroup>
                                </select>
                            </div>

                            {/* Filter 4: 4Ps Area */}
                            <div className="space-y-1">
                                <label
                                    htmlFor={is4psId}
                                    className="text-xs font-bold text-muted-foreground"
                                >
                                    4Ps Program Area
                                </label>
                                <select
                                    id={is4psId}
                                    value={filters.is_4ps}
                                    onChange={(e) =>
                                        applyFilters({
                                            is_4ps: e.target.value as 'all' | 'yes' | 'no',
                                        })
                                    }
                                    className="h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                                >
                                    <option value="all">All (4Ps &amp; Non-4Ps)</option>
                                    <option value="yes">4Ps Program Areas Only</option>
                                    <option value="no">Non-4Ps Areas Only</option>
                                </select>
                            </div>

                            {/* Filter 5: Urban / Rural */}
                            <div className="space-y-1">
                                <label
                                    htmlFor={urbanRuralId}
                                    className="text-xs font-bold text-muted-foreground"
                                >
                                    Urban / Rural Class
                                </label>
                                <select
                                    id={urbanRuralId}
                                    value={filters.urban_rural}
                                    onChange={(e) =>
                                        applyFilters({
                                            urban_rural: e.target.value as 'all' | 'urban' | 'rural',
                                        })
                                    }
                                    className="h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                                >
                                    <option value="all">All Classifications</option>
                                    <option value="urban">Urban Only</option>
                                    <option value="rural">Rural Only</option>
                                </select>
                            </div>

                            {/* Filter 6: Event Selector */}
                            <div className="space-y-1">
                                <label
                                    htmlFor={eventSelectId}
                                    className="text-xs font-bold text-muted-foreground"
                                >
                                    Target Event
                                </label>
                                <select
                                    id={eventSelectId}
                                    value={filters.event_id}
                                    onChange={(e) => applyFilters({ event_id: e.target.value })}
                                    className="h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                                >
                                    <option value="all">All Events</option>
                                    {events.map((evt) => (
                                        <option key={evt.id} value={evt.id}>
                                            {evt.title} ({evt.status})
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        {/* Search and Records Per Page */}
                        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <form
                                onSubmit={handleSearchSubmit}
                                className="relative flex-1 sm:max-w-md"
                            >
                                <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
                                <Input
                                    type="text"
                                    placeholder="Search by city, province, or PSGC code..."
                                    value={searchInput}
                                    onChange={(e) => setSearchInput(e.target.value)}
                                    className="h-9 pl-8 pr-16 text-xs"
                                />
                                {searchInput && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setSearchInput('');
                                            applyFilters({ search: '' });
                                        }}
                                        className="absolute right-8 top-2.5 text-muted-foreground hover:text-foreground"
                                        title="Clear search"
                                    >
                                        <X className="size-4" />
                                    </button>
                                )}
                                <Button
                                    type="submit"
                                    size="sm"
                                    variant="secondary"
                                    className="absolute right-1 top-1 h-7 px-2.5 text-[11px] font-bold"
                                >
                                    Find
                                </Button>
                            </form>

                            {/* Page Size Selector */}
                            <div className="flex items-center gap-2 self-end sm:self-auto">
                                <label
                                    htmlFor={perPageId}
                                    className="text-xs text-muted-foreground whitespace-nowrap"
                                >
                                    Show per page:
                                </label>
                                <select
                                    id={perPageId}
                                    value={filters.per_page}
                                    onChange={(e) =>
                                        applyFilters({ per_page: Number(e.target.value) })
                                    }
                                    className="h-8 rounded-md border border-input bg-background px-2 text-xs shadow-xs"
                                >
                                    <option value="15">15</option>
                                    <option value="25">25</option>
                                    <option value="50">50</option>
                                    <option value="100">100</option>
                                    <option value="200">200</option>
                                </select>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                {/* Table Data Listing Card */}
                <Card className="border-border/60 shadow-xs print:border-none print:shadow-none">
                    <CardHeader className="p-4 pb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between print:hidden">
                        <div>
                            <CardTitle className="text-base font-bold">
                                {filters.registration_status === 'no_registered' && (
                                    <span>LGUs with No Registered Guest</span>
                                )}
                                {filters.registration_status === 'invited_unregistered' && (
                                    <span>Invited LGUs Pending Registration</span>
                                )}
                                {filters.registration_status === 'no_attendees' && (
                                    <span>LGUs with Zero Attendees (No Record)</span>
                                )}
                                {filters.registration_status === 'with_registered' && (
                                    <span>LGUs with Registered Guests</span>
                                )}
                                {filters.registration_status === 'all' && (
                                    <span>All LGUs Master Attendance List</span>
                                )}
                                {activeCategory && (
                                    <span className="ml-2 text-xs font-normal text-muted-foreground">
                                        (Filtered for: <strong className="text-foreground">{activeCategory.name}</strong>)
                                    </span>
                                )}
                            </CardTitle>
                            <CardDescription className="text-xs">
                                Showing {unrepresented.from ?? 0} to {unrepresented.to ?? 0} of{' '}
                                {unrepresented.total.toLocaleString()} total matching records
                            </CardDescription>
                        </div>
                    </CardHeader>

                    <CardContent className="p-0">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs border-collapse">
                                <thead>
                                    <tr className="border-y border-border bg-muted/40 font-bold uppercase tracking-wider text-muted-foreground print:bg-neutral-100 print:text-neutral-900 print:border-neutral-900">
                                        <th className="p-3 w-12 text-center">#</th>
                                        <th className="p-3">
                                            <button
                                                type="button"
                                                onClick={() => handleSort('name')}
                                                className="inline-flex items-center gap-1 hover:text-foreground"
                                            >
                                                <span>LGU Entity</span>
                                                <ArrowUpDown className="size-3" />
                                            </button>
                                        </th>
                                        <th className="p-3">
                                            <button
                                                type="button"
                                                onClick={() => handleSort('province')}
                                                className="inline-flex items-center gap-1 hover:text-foreground"
                                            >
                                                <span>Province</span>
                                                <ArrowUpDown className="size-3" />
                                            </button>
                                        </th>
                                        <th className="p-3">Region &amp; PSGC</th>
                                        <th className="p-3">Classification</th>
                                        <th className="p-3">Status</th>
                                        <th className="p-3 text-center">
                                            <button
                                                type="button"
                                                onClick={() => handleSort('registered')}
                                                className="inline-flex items-center gap-1 hover:text-foreground"
                                            >
                                                <span>Registered</span>
                                                <ArrowUpDown className="size-3" />
                                            </button>
                                        </th>
                                        <th className="p-3 text-center">
                                            <button
                                                type="button"
                                                onClick={() => handleSort('invited')}
                                                className="inline-flex items-center gap-1 hover:text-foreground"
                                            >
                                                <span>Invited</span>
                                                <ArrowUpDown className="size-3" />
                                            </button>
                                        </th>
                                        <th className="p-3 text-center">
                                            <button
                                                type="button"
                                                onClick={() => handleSort('total')}
                                                className="inline-flex items-center gap-1 hover:text-foreground"
                                            >
                                                <span>Total</span>
                                                <ArrowUpDown className="size-3" />
                                            </button>
                                        </th>
                                        <th className="p-3 text-right print:hidden">Action</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border print:divide-neutral-300">
                                    {unrepresented.data.length === 0 ? (
                                        <tr>
                                            <td
                                                colSpan={10}
                                                className="p-8 text-center text-muted-foreground"
                                            >
                                                <div className="flex flex-col items-center justify-center gap-2">
                                                    <CheckCircle2 className="size-8 text-emerald-500" />
                                                    <p className="font-semibold text-foreground text-sm">
                                                        No Matching Records Found
                                                    </p>
                                                    <p className="text-xs max-w-sm text-muted-foreground">
                                                        No provinces or municipalities matched your current filter criteria.
                                                    </p>
                                                    {hasActiveFilters && (
                                                        <Button
                                                            type="button"
                                                            variant="outline"
                                                            size="sm"
                                                            onClick={handleResetFilters}
                                                            className="mt-2 text-xs"
                                                        >
                                                            Reset All Filters
                                                        </Button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ) : (
                                        unrepresented.data.map((item, idx) => {
                                            const itemNumber = (unrepresented.from ?? 1) + idx;
                                            const isCaraga = item.region_code === 16;

                                            return (
                                                <tr
                                                    key={item.id}
                                                    className={cn(
                                                        'transition-colors hover:bg-muted/30 print:hover:bg-transparent',
                                                        item.type === 'province' && 'bg-primary/5 font-medium'
                                                    )}
                                                >
                                                    {/* Row Number */}
                                                    <td className="p-3 text-center font-mono text-xs text-muted-foreground">
                                                        {itemNumber}
                                                    </td>

                                                    {/* Name & Type */}
                                                    <td className="p-3">
                                                        <div className="flex flex-col gap-0.5">
                                                            <div className="flex items-center gap-2">
                                                                <span className="font-bold text-foreground">
                                                                    {item.name}
                                                                </span>
                                                                {item.type === 'province' ? (
                                                                    <Badge
                                                                        variant="outline"
                                                                        className="border-primary/40 bg-primary/10 text-[10px] font-bold text-primary"
                                                                    >
                                                                        Province
                                                                    </Badge>
                                                                ) : (
                                                                    <Badge
                                                                        variant="secondary"
                                                                        className="text-[10px] font-medium"
                                                                    >
                                                                        Municipality
                                                                    </Badge>
                                                                )}
                                                            </div>
                                                            {item.type === 'province' && (
                                                                <span className="text-[11px] text-muted-foreground">
                                                                    Comprises {item.total_cities ?? 0} cities &amp; municipalities
                                                                </span>
                                                            )}
                                                        </div>
                                                    </td>

                                                    {/* Province */}
                                                    <td className="p-3 font-medium">
                                                        <span>{item.province_name}</span>
                                                    </td>

                                                    {/* Region & PSGC */}
                                                    <td className="p-3">
                                                        <div className="flex flex-col">
                                                            <span className="font-medium text-foreground">
                                                                {item.region_name}
                                                            </span>
                                                            {item.psgc && (
                                                                <span className="font-mono text-[10px] text-muted-foreground">
                                                                    PSGC: {item.psgc}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </td>

                                                    {/* Classification */}
                                                    <td className="p-3">
                                                        <div className="flex flex-wrap items-center gap-1.5">
                                                            {item.is_4ps ? (
                                                                <Badge
                                                                    variant="outline"
                                                                    className="border-emerald-500/40 bg-emerald-500/10 text-[10px] font-bold text-emerald-700 dark:text-emerald-400"
                                                                >
                                                                    4Ps Area
                                                                </Badge>
                                                            ) : (
                                                                <Badge
                                                                    variant="outline"
                                                                    className="border-border text-[10px] text-muted-foreground"
                                                                >
                                                                    Non-4Ps
                                                                </Badge>
                                                            )}

                                                            {item.type === 'city' && (
                                                                <Badge
                                                                    variant="secondary"
                                                                    className="text-[10px]"
                                                                >
                                                                    {item.is_urban ? 'Urban' : 'Rural'}
                                                                </Badge>
                                                            )}
                                                        </div>
                                                    </td>

                                                    {/* Registration Status */}
                                                    <td className="p-3">
                                                        {item.registered_count > 0 ? (
                                                            <Badge
                                                                variant="outline"
                                                                className="border-emerald-500/40 bg-emerald-500/10 text-[11px] font-bold text-emerald-700 dark:text-emerald-400 gap-1"
                                                            >
                                                                <Check className="size-3" />
                                                                <span>Registered</span>
                                                            </Badge>
                                                        ) : item.invited_count > 0 ? (
                                                            <Badge
                                                                variant="outline"
                                                                className="border-amber-500/40 bg-amber-500/10 text-[11px] font-bold text-amber-700 dark:text-amber-400 gap-1"
                                                            >
                                                                <Clock className="size-3" />
                                                                <span>Invited (Pending)</span>
                                                            </Badge>
                                                        ) : (
                                                            <Badge
                                                                variant="outline"
                                                                className="border-rose-500/40 bg-rose-500/10 text-[11px] font-bold text-rose-700 dark:text-rose-400 gap-1"
                                                            >
                                                                <UserMinus className="size-3" />
                                                                <span>Zero Attendees</span>
                                                            </Badge>
                                                        )}
                                                    </td>

                                                    {/* Registered Count */}
                                                    <td className="p-3 text-center">
                                                        <span
                                                            className={cn(
                                                                'font-mono text-xs font-bold px-2 py-0.5 rounded-md',
                                                                item.registered_count > 0
                                                                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                                                                    : 'text-muted-foreground'
                                                            )}
                                                        >
                                                            {item.registered_count}
                                                        </span>
                                                        {item.type === 'province' && (item.prov_wide_registered ?? 0) > 0 && (
                                                            <div className="text-[10px] text-muted-foreground">
                                                                ({item.prov_wide_registered} prov-wide)
                                                            </div>
                                                        )}
                                                    </td>

                                                    {/* Invited Count */}
                                                    <td className="p-3 text-center">
                                                        <span
                                                            className={cn(
                                                                'font-mono text-xs font-semibold px-2 py-0.5 rounded-md',
                                                                item.invited_count > 0
                                                                    ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
                                                                    : 'text-muted-foreground'
                                                            )}
                                                        >
                                                            {item.invited_count}
                                                        </span>
                                                    </td>

                                                    {/* Total Count */}
                                                    <td className="p-3 text-center">
                                                        <span className="font-mono text-xs font-bold text-foreground">
                                                            {item.total_count}
                                                        </span>
                                                    </td>

                                                    {/* Action Column */}
                                                    <td className="p-3 text-right print:hidden">
                                                        <Link
                                                            href={
                                                                item.type === 'city'
                                                                    ? `/attendees?province_id=${item.province_code}&city_id=${item.code}${filters.category_id ? `&category_id=${filters.category_id}` : ''}`
                                                                    : `/attendees?province_id=${item.code}${filters.category_id ? `&category_id=${filters.category_id}` : ''}`
                                                            }
                                                        >
                                                            <Button
                                                                type="button"
                                                                variant="outline"
                                                                size="sm"
                                                                className="h-7 gap-1 px-2.5 text-[11px] font-bold text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/40"
                                                                title={`Register attendee for ${item.name}`}
                                                            >
                                                                <Plus className="size-3" />
                                                                <span>Register</span>
                                                            </Button>
                                                        </Link>
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>

                        {/* Pagination Bar */}
                        {unrepresented.last_page > 1 && (
                            <div className="flex flex-col gap-3 border-t border-border p-4 sm:flex-row sm:items-center sm:justify-between print:hidden">
                                <div className="text-xs text-muted-foreground">
                                    Page <strong>{unrepresented.current_page}</strong> of{' '}
                                    <strong>{unrepresented.last_page}</strong> (
                                    {unrepresented.total.toLocaleString()} total items)
                                </div>

                                <div className="flex flex-wrap items-center gap-1">
                                    {/* Previous Page Link */}
                                    {unrepresented.current_page > 1 && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                const prevPage = unrepresented.current_page - 1;
                                                const url = new URL(window.location.href);
                                                url.searchParams.set('page', String(prevPage));
                                                router.get(url.toString(), {}, { preserveState: true, preserveScroll: true });
                                            }}
                                            className="inline-flex size-8 items-center justify-center rounded-md border border-input bg-background text-xs font-medium hover:bg-muted"
                                            title="Previous page"
                                        >
                                            <ChevronLeft className="size-4" />
                                        </button>
                                    )}

                                    {/* Links */}
                                    {unrepresented.links
                                        .filter(
                                            (l) =>
                                                !l.label.includes('&laquo;') &&
                                                !l.label.includes('&raquo;')
                                        )
                                        .map((link, i) => {
                                            const isCurrent = link.active;
                                            return (
                                                <button
                                                    key={i}
                                                    type="button"
                                                    disabled={!link.url}
                                                    onClick={() => {
                                                        if (link.url) {
                                                            router.get(
                                                                link.url,
                                                                {},
                                                                {
                                                                    preserveState: true,
                                                                    preserveScroll: true,
                                                                }
                                                            );
                                                        }
                                                    }}
                                                    className={cn(
                                                        'inline-flex size-8 items-center justify-center rounded-md text-xs font-bold transition-colors',
                                                        isCurrent
                                                            ? 'bg-primary text-primary-foreground shadow-xs'
                                                            : 'border border-input bg-background hover:bg-muted text-muted-foreground'
                                                    )}
                                                >
                                                    {link.label}
                                                </button>
                                            );
                                        })}

                                    {/* Next Page Link */}
                                    {unrepresented.current_page < unrepresented.last_page && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                const nextPage = unrepresented.current_page + 1;
                                                const url = new URL(window.location.href);
                                                url.searchParams.set('page', String(nextPage));
                                                router.get(url.toString(), {}, { preserveState: true, preserveScroll: true });
                                            }}
                                            className="inline-flex size-8 items-center justify-center rounded-md border border-input bg-background text-xs font-medium hover:bg-muted"
                                            title="Next page"
                                        >
                                            <ChevronRight className="size-4" />
                                        </button>
                                    )}
                                </div>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>
        </>
    );
}
