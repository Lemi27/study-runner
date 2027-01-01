import { lazy, Suspense, useCallback, useState } from "react";
import { CoinIcon } from "../components/CoinIcon";
import { Quietly } from "../components/ErrorBoundary";
import { LoadState } from "../components/LoadState";
import { ErrorLine, Key, Tabs } from "../components/ui";
import { api, errorMessage } from "../lib/api";
import { localDay } from "../lib/days";
import { ITEM_NAMES } from "../lib/items";
import { useLoad } from "../lib/useLoad";
import type { Home, ShopItem } from "../types";

const Showcase = lazy(() => import("../game/Showcase"));

/** Try on, unlock and choose characters and worlds. */
export function Locker() {
  const { data: home, setData, error, retry } = useLoad(
    useCallback(() => api.get<Home>(`/me?day=${localDay()}`), []),
    "home",
  );
  const [trying, setTrying] = useState<ShopItem | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  if (home === null) return <LoadState error={error} onRetry={retry} />;

  const inUse = (item: ShopItem) => home[item.kind] === item.id;

  async function choose(item: ShopItem) {
    setBusy(true);
    setProblem(null);
    try {
      let { coins } = home!;
      if (item.owned) await api.patch("/me", { [item.kind]: item.id });
      else ({ coins } = await api.post<{ coins: number }>("/me/unlocks", { itemId: item.id }));
      setData(
        (h) =>
          h && {
            ...h,
            coins,
            [item.kind]: item.id,
            shop: h.shop.map((i) => (i.id === item.id ? { ...i, owned: true } : i)),
          },
      );
    } catch (err) {
      setProblem(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const character = trying?.kind === "character" ? trying.id : home.character;
  const world = trying?.kind === "world" ? trying.id : home.world;
  const missing = trying ? trying.price - home.coins : 0;

  return (
    <div className="min-h-svh bg-white pb-36">
      <div className="sticky top-0 z-[5] bg-white">
        <div className="relative h-[34svh] max-h-96 min-h-56 overflow-hidden bg-sky">
          <Quietly>
            <Suspense>
              <Showcase character={character} world={world} />
            </Suspense>
          </Quietly>
          <div className="absolute inset-x-0 top-0 mx-auto flex max-w-2xl items-start justify-between p-4 pt-[max(1rem,env(safe-area-inset-top))]">
            <h1 className="shout outlined text-4xl">Locker</h1>
            <span className="flex min-h-11 items-center gap-1.5 rounded-full bg-ink pr-4 pl-2.5 text-lg font-black text-white tabular-nums">
              <CoinIcon />
              {home.coins}
            </span>
          </div>
        </div>
        <div className="mx-auto flex min-h-22 max-w-2xl items-center justify-between gap-4 border-b-2 border-rule px-5 py-3">
          {trying === null || inUse(trying) ? (
            <p>Tap anything to try it on. Right answers earn the most coins.</p>
          ) : (
            <>
              <p className="min-w-0">
                <span className="block text-xl font-black">{ITEM_NAMES[trying.id].name}</span>
                <span className="block text-sm text-ink-soft">
                  {!trying.owned && missing > 0 ? `${missing} more coins to go` : ITEM_NAMES[trying.id].about}
                </span>
              </p>
              <Key onClick={() => choose(trying)} disabled={busy || (!trying.owned && missing > 0)} className="shrink-0">
                {trying.owned ? (
                  "Use"
                ) : (
                  <>
                    <CoinIcon className="size-6 rounded-full ring-2 ring-white" /> {trying.price}
                  </>
                )}
              </Key>
            </>
          )}
        </div>
      </div>
      <main className="mx-auto max-w-2xl px-5">
        <ErrorLine>{problem}</ErrorLine>
        {(["character", "world"] as const).map((kind) => (
          <section key={kind} className="mt-7">
            <h2 className="text-xl font-black">{kind === "character" ? "Runners" : "Worlds"}</h2>
            <ul className="rows mt-2">
              {home.shop
                .filter((item) => item.kind === kind)
                .map((item) => {
                  const on = trying?.id === item.id || (trying?.kind !== kind && inUse(item));
                  return (
                    <li key={item.id}>
                      <button
                        onClick={() => setTrying(item)}
                        aria-pressed={on}
                        className={`flex min-h-17 w-full items-center justify-between gap-4 px-3 py-2 text-left ${on ? "bg-[#e9f4ff]" : ""}`}
                      >
                        <span className="min-w-0">
                          <span className="block text-lg font-bold">{ITEM_NAMES[item.id].name}</span>
                          <span className="block text-sm text-ink-soft">{ITEM_NAMES[item.id].about}</span>
                        </span>
                        <span className="flex shrink-0 items-center gap-1.5 font-black tabular-nums">
                          {inUse(item) ? (
                            <span className="text-mat-dark">In use</span>
                          ) : item.owned ? (
                            <span className="font-bold text-ink-soft">Yours</span>
                          ) : (
                            <>
                              <CoinIcon className="size-5" /> {item.price}
                            </>
                          )}
                        </span>
                      </button>
                    </li>
                  );
                })}
            </ul>
          </section>
        ))}
      </main>
      <Tabs />
    </div>
  );
}
