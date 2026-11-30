import Link from "next/link";
import type { Metadata } from "next";
import { GsapStagger } from "@/components/motion/gsap-stagger";
import { MenuItemCard } from "@/components/menu/menu-item-card";
import { MenuFilters, buildHref } from "@/components/menu/menu-filters";
import { SearchField } from "@/components/menu/search-field";
import { OrderProgress } from "@/components/orders/order-progress";
import { TicketBar, TicketRail } from "@/components/menu/ticket";
import { ButtonLink } from "@/components/ui/button";
import { BackLink } from "@/components/shared/back-link";
import { EmptyState } from "@/components/ui/empty-state";
import { getCurrentUser } from "@/lib/auth";
import { getServerToken } from "@/lib/server-token";
import {
  categoryCounts,
  fetchActiveOrder,
  fetchFavoriteIds,
  fetchMenu,
  fetchRatingStats,
} from "@/lib/customer-data";
import { orderCode } from "@/lib/format";
import { menuPage } from "@/lib/menu-pagination";
import { MenuPagination } from "@/components/menu/pagination";

export const metadata: Metadata = { title: "Menu" };

/**
 * The menu, laid out like the counter: categories on the left, the drinks in
 * the middle, and the order you are building on a ticket on the right.
 * Below `xl` the sidebar becomes the category chip row and the ticket folds
 * into a bar pinned above the phone tab bar.
 *
 * Every filter is a URL (`?category=…&flavor=…&q=…`), so it survives the back
 * button and can be shared. Guests can browse; ordering requires sign-in.
 */
export default async function MenuPage({
  searchParams,
}: {
  searchParams: Promise<{ flavor?: string; category?: string; q?: string; page?: string }>;
}) {
  const { flavor, category, q, page: requestedPage } = await searchParams;
  const query = q?.trim() ?? "";
  const user = await getCurrentUser();
  const token = user ? (await getServerToken()) ?? "" : "";

  const [menu, ratingStats, favoriteIds, activeOrder] = await Promise.all([
    fetchMenu(),
    fetchRatingStats(),
    user ? fetchFavoriteIds(token) : Promise.resolve(new Set<string>()),
    user ? fetchActiveOrder(token) : Promise.resolve(null),
  ]);

  const items = menu ?? [];
  const categories = categoryCounts(items);
  const needle = query.toLowerCase();
  const visible = items.filter((item) => {
    if (category && item.category !== category) return false;
    if (flavor && item.flavor !== flavor) return false;
    if (!needle) return true;
    return [item.name, item.flavor, item.category, item.description ?? ""].some((s) =>
      s.toLowerCase().includes(needle)
    );
  });
  const isFiltered = Boolean(flavor || category || query);
  const pagination = menuPage(visible.length, requestedPage);
  const pageItems = visible.slice(pagination.start, pagination.end);

  return (
    <div>
      <div className="mb-4">
        <BackLink href="/" />
      </div>
      <div className="grid items-start gap-6 xl:grid-cols-[13rem_minmax(0,1fr)_20rem]">
        <div className="sticky top-0 z-30 min-w-0 xl:top-4 xl:z-auto">
          <div className="-mx-6 flex h-[5.25rem] items-center bg-surface px-6 py-3 sm:-mx-8 sm:h-24 sm:px-8 xl:mx-0 xl:mb-6 xl:block xl:h-auto xl:px-0 xl:py-0">
            <h1 className="display text-[clamp(2.5rem,6vw,3.75rem)] leading-[0.9] text-ink [overflow-wrap:anywhere]">{category ?? "The menu"}</h1>
          </div>
          {/* Categories, from xl. Below that the chip row in MenuFilters shows. */}
          <nav aria-label="Menu categories" className="hidden gap-1 xl:grid">
            <SideLink href={buildHref({ query })} current={!category} label="All" count={items.length} />
            {categories.map((c) => (
              <SideLink
                key={c.name}
                href={buildHref({ query, category: c.name })}
                current={category === c.name}
                label={c.name}
                count={c.count}
              />
            ))}
          </nav>
        </div>

        <div className="@container/menu-products min-w-0">
          {activeOrder && (
            <Link
              href={`/orders/${activeOrder.id}`}
              className="ui-caps mb-4 flex min-h-11 items-center justify-between gap-3 rounded-2xl bg-inverse-card px-4 text-2xs text-inverse-card-fg ring-1 ring-line xl:hidden"
            >
              <span>
                {orderCode(activeOrder.id, activeOrder.pickup_code)} · {activeOrder.status === "ready" ? "Ready for pickup" : "On its way"}
              </span>
              <span>Track &rarr;</span>
            </Link>
          )}

          <SearchField query={query} flavor={flavor} category={category} />
          <div className="mt-4 flex flex-col gap-3">
            <MenuFilters
              categories={categories.map((c) => c.name)}
              state={{ category, flavor, query }}
              categoryRowClassName="xl:hidden"
            />
            {isFiltered && !query && (
              <Link
                href="/menu"
                className="ui-caps inline-flex min-h-11 items-center self-start text-2xs text-accent-ink underline underline-offset-4 hover:text-ink"
              >
                Clear filters
              </Link>
            )}
          </div>

          <div id="menu-results" tabIndex={-1} className="mt-6 scroll-mt-[6.25rem] sm:scroll-mt-28 xl:scroll-mt-4">
            {menu === null ? (
              <EmptyState
                as="h2"
                title="We couldn't load the menu"
                body="Something went wrong on our end. Try refreshing the page."
                action={<ButtonLink href="/menu" variant="outline">Try again</ButtonLink>}
              />
            ) : items.length === 0 ? (
              <EmptyState as="h2" title="The menu is being set up" body="Nothing has been added yet. Check back shortly." />
            ) : visible.length === 0 ? (
              <EmptyState
                as="h2"
                title="Nothing matches that"
                body={
                  query
                    ? `Nothing matched “${query}”. Try a different word or clear the filters.`
                    : "There is nothing in this part of the menu right now."
                }
                action={<ButtonLink href="/menu" variant="outline">Show everything</ButtonLink>}
              />
            ) : (
              <GsapStagger
                mode="scroll"
                selector="li"
                y={10}
                stagger={0.065}
                duration={0.65}
                resetKey={`${category ?? ""}:${flavor ?? ""}:${query}:${pagination.page}`}
              >
                <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 @min-[600px]/menu-products:grid-cols-3 @min-[880px]/menu-products:grid-cols-4">
                  {pageItems.map((item) => {
                    const stat = ratingStats.get(item.id);
                    return (
                      <li key={item.id} className="flex">
                        <MenuItemCard
                          item={item}
                          averageRating={stat?.average ?? null}
                          ratingCount={stat?.count ?? 0}
                          isFavorite={favoriteIds.has(item.id)}
                          isLoggedIn={!!user}
                        />
                      </li>
                    );
                  })}
                </ul>
              </GsapStagger>
            )}
          </div>
          {menu !== null && visible.length > 0 && (
            <MenuPagination page={pagination.page} pages={pagination.pages} state={{ category, flavor, query }} />
          )}
        </div>

        <aside aria-label="Your order" className="sticky top-4 hidden gap-3 xl:grid">
          {activeOrder && (
            <Link
              href={`/orders/${activeOrder.id}`}
              className="block rounded-2xl bg-inverse-card p-4 text-inverse-card-fg ring-1 ring-line"
            >
              <span className="ui-caps flex justify-between text-2xs">
                <span>{orderCode(activeOrder.id, activeOrder.pickup_code)}</span>
                <span>Track &rarr;</span>
              </span>
              <span className="mt-3 block">
                <OrderProgress status={activeOrder.status} tone="inverse" />
              </span>
            </Link>
          )}
          {user ? <TicketRail /> : (
            <div className="ticket-edges bg-card px-5 py-7">
              <h2 className="display text-2xl text-ink">Ready to order?</h2>
              <ButtonLink href="/login?next=/menu" className="mt-5 w-full">Log in to order</ButtonLink>
            </div>
          )}
        </aside>
      </div>

      {/* Keeps the last row clear of the pinned ticket bar below xl. */}
      {user && <div aria-hidden="true" className="h-20 xl:hidden" />}
      {user && <TicketBar />}
    </div>
  );
}

function SideLink({ href, current, label, count }: { href: string; current: boolean; label: string; count: number }) {
  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      className={`ui-caps flex min-h-11 items-center justify-between rounded-xl px-3.5 text-2xs transition-colors ${
        current ? "bg-ink text-surface" : "text-ink-soft hover:bg-raised hover:text-ink"
      }`}
    >
      {label}
      <span className={current ? "opacity-70" : "text-muted"}>{count}</span>
    </Link>
  );
}
