import React, { useCallback, useEffect, useState } from 'react';
import {
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import { Icon } from './components/Icon';
import { Button } from './components/Button';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { ReviewExplorerPage } from './pages/ReviewExplorerPage';
import { SentimentAnalysisPage } from './pages/SentimentAnalysisPage';
import { AIAssistantPage } from './pages/AIAssistantPage';
import { AgenticAIPage } from './pages/AgenticAIPage';
import { ReportsPage } from './pages/ReportsPage';
import { MenuIntelligencePage } from './pages/MenuIntelligencePage';
import { RecommendationsPage } from './pages/RecommendationsPage';
import { CompetitorsPage } from './pages/CompetitorsPage';
import { ReviewQualityPage } from './pages/ReviewQualityPage';
import { SettingsPage } from './pages/SettingsPage';
import {
  clearStoredSession,
  fetchDashboardSummaryApi,
  fetchMeApi,
  fetchRestaurantsApi,
  getStoredToken,
  getStoredUser,
  logoutApi,
} from './api/client';

// Satisfaction Trends (date-based) is intentionally hidden because Zomato reviews lack dates.
const TABS = [
  { id: 'dashboard', label: 'Overview', icon: 'dashboard' },
  { id: 'explorer', label: 'Reviews', icon: 'rate_review' },
  { id: 'assistant', label: 'Ask AI', icon: 'auto_awesome' },
  { id: 'agentic', label: 'Agentic AI', icon: 'smart_toy' },
  { id: 'reports', label: 'Reports', icon: 'assessment' },
  { id: 'menu', label: 'Menu Intelligence', icon: 'restaurant_menu' },
  { id: 'recommendations', label: 'Recommendations', icon: 'lightbulb' },
  { id: 'competitors', label: 'Competitors', icon: 'compare_arrows' },
  { id: 'quality', label: 'Review Quality', icon: 'verified_user' },
];

const CUISINE_BY_KEYWORD = [
  ['biriyani', ['Biryani', 'North Indian', 'Mughlai']],
  ['biryani', ['Biryani', 'North Indian', 'Mughlai']],
  ['pizza', ['Pizza', 'Italian', 'Fast Food']],
  ['brew', ['Continental', 'North Indian', 'Finger Food']],
  ['box8', ['North Indian', 'Biryani', 'Meals']],
  ['marwa', ['North Indian', 'Mughlai', 'Chinese']],
  ['thindi', ['South Indian', 'Street Food']],
  ['cafe', ['Cafe', 'Beverages', 'Desserts']],
];

function getRestaurantCuisines(restaurant) {
  if (Array.isArray(restaurant?.cuisines) && restaurant.cuisines.length > 0) {
    return restaurant.cuisines;
  }
  if (typeof restaurant?.cuisines === 'string' && restaurant.cuisines.trim()) {
    return restaurant.cuisines.split(',').map((c) => c.trim()).filter(Boolean);
  }
  const lower = (restaurant?.name || '').toLowerCase();
  for (const [kw, list] of CUISINE_BY_KEYWORD) {
    if (lower.includes(kw)) return list;
  }
  return ['Zomato Listing'];
}

const VALID_VIEWS = new Set([
  'dashboard',
  'explorer',
  'assistant',
  'agentic',
  'reports',
  'menu',
  'recommendations',
  'competitors',
  'quality',
  'settings',
  'login',
]);

export default function App() {
  const location = useLocation();
  const routerNavigate = useNavigate();

  const [authChecking, setAuthChecking] = useState(() => Boolean(getStoredToken()));
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [user, setUser] = useState(() => getStoredUser());
  const [restaurants, setRestaurants] = useState([]);
  const [restaurantSearch, setRestaurantSearch] = useState('');
  const [restaurantId, setRestaurantId] = useState('');
  const [dashboardSummary, setDashboardSummary] = useState(null);
  const [loadingSummary, setLoadingSummary] = useState(false);
  const [explorerAspect, setExplorerAspect] = useState('All Aspects (8)');
  const [assistantQuery, setAssistantQuery] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);

  const syncBackendSession = useCallback(async (searchTerm = '') => {
    const token = getStoredToken();
    if (!token) {
      setIsAuthenticated(false);
      setUser(null);
      setRestaurants([]);
      setRestaurantId('');
      setDashboardSummary(null);
      setAuthChecking(false);
      return false;
    }
    try {
      const [me, apiRestaurants] = await Promise.all([
        fetchMeApi(),
        fetchRestaurantsApi(searchTerm),
      ]);
      setUser(me);
      setIsAuthenticated(true);
      setRestaurants(apiRestaurants);
      if (apiRestaurants.length > 0) {
        setRestaurantId((prev) =>
          apiRestaurants.some((r) => r.id === prev) ? prev : apiRestaurants[0].id
        );
      } else {
        setRestaurantId('');
      }
      return true;
    } catch (err) {
      if (err.status === 401) {
        clearStoredSession();
      }
      setIsAuthenticated(false);
      setUser(null);
      setRestaurants([]);
      setRestaurantId('');
      setDashboardSummary(null);
      return false;
    } finally {
      setAuthChecking(false);
    }
  }, []);

  useEffect(() => {
    syncBackendSession();
  }, [syncBackendSession]);

  useEffect(() => {
    let cancelled = false;
    async function loadSummary() {
      if (!isAuthenticated || !restaurantId) {
        setDashboardSummary(null);
        return;
      }
      setLoadingSummary(true);
      try {
        const data = await fetchDashboardSummaryApi(restaurantId);
        if (!cancelled) {
          setDashboardSummary(data);
        }
      } catch {
        if (!cancelled) {
          setDashboardSummary(null);
        }
      } finally {
        if (!cancelled) {
          setLoadingSummary(false);
        }
      }
    }
    loadSummary();
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, restaurantId, refreshTick]);

  const handleRestaurantSearchSubmit = async (e) => {
    e.preventDefault();
    if (!isAuthenticated) return;
    try {
      const list = await fetchRestaurantsApi(restaurantSearch);
      setRestaurants(list);
      if (list.length > 0 && !list.some((r) => r.id === restaurantId)) {
        setRestaurantId(list[0].id);
      }
    } catch {
      // ignore transient search errors
    }
  };

  const handleSignOut = async () => {
    await logoutApi();
    setIsAuthenticated(false);
    setUser(null);
    setRestaurants([]);
    setRestaurantId('');
    setDashboardSummary(null);
    routerNavigate('/login', { replace: true });
  };

  const activeSegment = location.pathname.replace(/^\//, '').split('/')[0] || 'dashboard';
  const activeView = VALID_VIEWS.has(activeSegment) ? activeSegment : 'dashboard';

  const navigate = (viewId) => {
    routerNavigate(`/${viewId}`);
  };

  if (authChecking) {
    return (
      <div className="min-h-screen bg-[var(--bg-page)] flex items-center justify-center p-6">
        <div className="ri-card px-6 py-4 font-body text-body-md text-[var(--text-secondary)]">
          Verifying session...
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    if (activeView !== 'login') {
      return <Navigate to="/login" replace />;
    }
    return (
      <LoginPage
        onAuthenticated={async (authenticatedUser) => {
          setUser(authenticatedUser);
          await syncBackendSession();
          routerNavigate('/dashboard', { replace: true });
        }}
      />
    );
  }

  if (activeView === 'login') {
    return <Navigate to="/dashboard" replace />;
  }

  const activeRestaurant =
    restaurants.find((r) => r.id === restaurantId) || restaurants[0] || null;
  const activeStats = dashboardSummary?.restaurant || activeRestaurant || {
    name: 'Select a Restaurant',
    shortName: 'Select a Restaurant',
    region: 'Bangalore',
    totalReviews: 0,
    avgRating: 0,
  };
  const cuisines = getRestaurantCuisines(activeStats);

  const handleInspectAspect = (aspect) => {
    setExplorerAspect(aspect);
    navigate('explorer');
  };

  const handleAskAI = (query = '') => {
    if (query) setAssistantQuery(query);
    navigate('assistant');
  };

  return (
    <div className="min-h-screen bg-[var(--bg-page)] text-[var(--text-primary)] flex flex-col">
      {/* Compact Top Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-[var(--border-subtle)]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigate('dashboard')}
            className="flex items-center gap-3 text-left min-w-0"
          >
            <div className="w-9 h-9 rounded-xl bg-[var(--accent-primary)] flex items-center justify-center text-white shrink-0">
              <Icon name="restaurant" size={20} />
            </div>
            <div className="min-w-0">
              <span className="font-headline text-title-lg text-[var(--text-primary)] block truncate">
                ReviewIntel
              </span>
            </div>
          </button>

          <div className="flex items-center gap-2.5 shrink-0">
            {user && (
              <button
                type="button"
                onClick={() => navigate('settings')}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white border border-[var(--border-subtle)] hover:bg-[var(--accent-tint)] text-[var(--text-primary)] transition-colors"
                title="Settings & Profile"
              >
                <span className="w-6 h-6 rounded-full bg-[var(--accent-primary)] text-white font-label text-label-sm flex items-center justify-center shrink-0">
                  {user.initials}
                </span>
                <span className="hidden sm:inline font-label text-label-lg truncate max-w-[140px]">
                  {user.fullName}
                </span>
              </button>
            )}

            <Button
              variant="secondary"
              size="sm"
              icon="logout"
              onClick={handleSignOut}
              aria-label="Sign out"
            >
              Logout
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 flex flex-col gap-6">
        {activeView !== 'settings' && (
          <>
            {/* Clean White-to-Cream Hero Header (no food illustrations or pattern decoration) */}
            <section className="ri-hero p-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="flex flex-col gap-2.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-3">
                    <h1 className="font-headline text-display-lg text-[var(--text-primary)] break-words">
                      {activeStats.name}
                    </h1>
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[var(--accent-primary)] text-white font-label text-label-sm tabular-nums shrink-0">
                      <Icon name="star" size={15} />
                      <span>
                        {activeStats.totalReviews > 0
                          ? Number(activeStats.avgRating ?? 0).toFixed(1)
                          : 'N/A'}
                      </span>
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[var(--text-secondary)] font-body text-body-md">
                    <span className="inline-flex items-center gap-1.5">
                      <Icon name="location_on" size={17} className="text-[var(--accent-primary)] shrink-0" />
                      <span>{activeStats.region}</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 tabular-nums">
                      <Icon name="forum" size={16} className="text-[var(--accent-primary)] shrink-0" />
                      <span>
                        {loadingSummary
                          ? 'Loading...'
                          : `${(activeStats.totalReviews ?? 0).toLocaleString()} reviews`}
                      </span>
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {cuisines.map((cuisine) => (
                      <span
                        key={cuisine}
                        className="px-3 py-0.5 rounded-full bg-white border border-[var(--border-subtle)] text-[var(--text-secondary)] font-label text-label-sm"
                      >
                        {cuisine}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Search & Select Restaurant */}
                <div className="flex flex-col gap-2.5 sm:min-w-[300px] shrink-0">
                  <form onSubmit={handleRestaurantSearchSubmit} className="flex gap-2">
                    <input
                      type="search"
                      value={restaurantSearch}
                      onChange={(e) => setRestaurantSearch(e.target.value)}
                      placeholder="Search restaurants..."
                      aria-label="Search Zomato restaurants"
                      className="flex-1 px-3.5 py-2 rounded-xl bg-white border border-[var(--border-subtle)] font-body text-body-md text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/70 focus:border-[var(--accent-primary)] focus:ring-1 focus:ring-[var(--accent-primary)]"
                    />
                    <Button type="submit" variant="primary" size="sm">
                      Find
                    </Button>
                  </form>

                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="restaurant-select"
                      className="font-label text-label-sm text-[var(--text-secondary)]"
                    >
                      Select Restaurant ({restaurants.length})
                    </label>
                    <select
                      id="restaurant-select"
                      aria-label="Active restaurant"
                      value={restaurantId}
                      onChange={(e) => setRestaurantId(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl bg-white border border-[var(--border-subtle)] font-body text-body-md text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:ring-1 focus:ring-[var(--accent-primary)] cursor-pointer"
                    >
                      {restaurants.length === 0 ? (
                        <option value="">No restaurants found</option>
                      ) : (
                        restaurants.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.shortName}
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                </div>
              </div>
            </section>

            {/* Navigation Tabs (All 9 tabs kept in order; soft rounded pills) */}
            <nav
              aria-label="Restaurant sections"
              className="flex flex-wrap items-center gap-2"
            >
              {TABS.map((tab) => {
                const isActive = activeView === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => navigate(tab.id)}
                    className={`inline-flex items-center justify-center gap-2 px-4 py-2 rounded-full font-label text-label-lg whitespace-nowrap shrink-0 transition-colors duration-state-change ${
                      isActive
                        ? 'bg-[var(--accent-primary)] text-white shadow-sm'
                        : 'bg-white text-[var(--text-primary)] border border-[var(--border-subtle)] hover:bg-[var(--accent-tint)] hover:text-[var(--accent-primary)]'
                    }`}
                  >
                    <Icon name={tab.icon} size={17} />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </nav>
          </>
        )}

        {/* Active Tab / Page Content */}
        <Routes>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route
            path="/dashboard"
            element={
              <div className="flex flex-col gap-6">
                <DashboardPage
                  restaurant={activeRestaurant}
                  summaryData={dashboardSummary}
                  loading={loadingSummary}
                  onNavigate={navigate}
                  onInspectAspect={handleInspectAspect}
                />
                <SentimentAnalysisPage
                  restaurantId={restaurantId}
                  onInspectAspect={handleInspectAspect}
                />
              </div>
            }
          />
          <Route
            path="/explorer"
            element={
              <ReviewExplorerPage
                restaurantId={restaurantId}
                initialAspect={explorerAspect}
                onAskAboutReview={(q) => handleAskAI(q)}
                onReviewsChanged={() => setRefreshTick((t) => t + 1)}
              />
            }
          />
          <Route
            path="/assistant"
            element={
              <AIAssistantPage
                restaurantId={restaurantId}
                restaurantName={activeRestaurant?.shortName || activeRestaurant?.name}
                initialQuery={assistantQuery}
                onInspectReview={() => navigate('explorer')}
              />
            }
          />
          <Route
            path="/agentic"
            element={
              <AgenticAIPage
                restaurantId={restaurantId}
                restaurantName={activeRestaurant?.shortName || activeRestaurant?.name}
              />
            }
          />
          <Route
            path="/reports"
            element={
              <ReportsPage
                restaurantId={restaurantId}
                restaurantName={activeRestaurant?.shortName || activeRestaurant?.name}
                onFeedbackSubmitted={() => setRefreshTick((t) => t + 1)}
                onNavigateExplorer={() => navigate('explorer')}
              />
            }
          />
          <Route
            path="/menu"
            element={
              <MenuIntelligencePage
                restaurantId={restaurantId}
                restaurantName={activeRestaurant?.shortName || activeRestaurant?.name}
              />
            }
          />
          <Route
            path="/recommendations"
            element={
              <RecommendationsPage
                restaurantId={restaurantId}
                onInspectAspect={handleInspectAspect}
              />
            }
          />
          <Route
            path="/competitors"
            element={<CompetitorsPage restaurantId={restaurantId} />}
          />
          <Route
            path="/quality"
            element={<ReviewQualityPage restaurantId={restaurantId} />}
          />
          <Route
            path="/settings"
            element={
              <div className="flex flex-col gap-4">
                <div>
                  <Button
                    variant="secondary"
                    size="sm"
                    icon="arrow_back"
                    onClick={() => navigate('dashboard')}
                  >
                    Back to Restaurant
                  </Button>
                </div>
                <SettingsPage
                  user={user}
                  onSaveUser={(nextUser) => setUser(nextUser)}
                />
              </div>
            }
          />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </main>
    </div>
  );
}
