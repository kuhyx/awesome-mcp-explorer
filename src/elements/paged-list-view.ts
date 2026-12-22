/**
 * The site build's list: the page ships the first rows only, so it stays small
 * on a phone. Rows are built from the dataset when first needed, and the list
 * grows a page at a time as its end comes into view.
 */
import type { Server } from "../lib/server.ts";

import { formatAge } from "../lib/format.ts";
import { buildRow } from "./build-row.ts";
import { required } from "./dom.ts";

export const PAGE_SIZE = 50;

interface Parts {
  readonly empty: HTMLElement;
  readonly end: HTMLElement;
  readonly list: HTMLElement;
  readonly rows: Map<string, HTMLElement>;
}

export class PagedListView {
  #ids: readonly string[] = [];
  #limit = PAGE_SIZE;
  #now = Date.now();
  #observer: IntersectionObserver | undefined;
  #parts: Parts | undefined;
  readonly #root: ParentNode;
  #servers = new Map<string, Server>();

  public constructor(root: ParentNode) {
    this.#root = root;
  }

  // Looked up on first use so this can be built before children parse.
  #all(): Parts {
    if (this.#parts !== undefined) return this.#parts;
    const list = required(this.#root, "[data-list]");
    const rows = [...list.querySelectorAll<HTMLElement>("[data-id]")];
    const end = list.ownerDocument.createElement("div");
    end.dataset.listEnd = "";
    end.style.minHeight = "1px";
    list.append(end);
    this.#parts = {
      empty: required(list, "[data-empty]"),
      end,
      list,
      rows: new Map(rows.map((row) => [String(row.dataset.id), row])),
    };
    return this.#parts;
  }

  #row(id: string): HTMLElement | undefined {
    const { list, rows } = this.#all();
    const known = rows.get(id);
    const server = this.#servers.get(id);
    if (known !== undefined || server === undefined) return known;
    const row = buildRow(server, list.ownerDocument);
    this.#age(row);
    rows.set(id, row);
    return row;
  }

  #age(root: ParentNode): void {
    for (const time of root.querySelectorAll("time.row-age")) {
      time.textContent = formatAge(time.getAttribute("datetime") ?? "", this.#now);
    }
  }

  /**
   * Puts the first `#limit` rows in the list; says whether anything moved.
   */
  #fill(): boolean {
    const { end, list } = this.#all();
    const wanted = this.#ids.slice(0, this.#limit).flatMap((id) => this.#row(id) ?? []);
    const shown = [...list.querySelectorAll<HTMLElement>("[data-id]")];
    if (shown.length === wanted.length && shown.every((row, index) => row === wanted[index])) return false;
    const kept = new Set(wanted);
    for (const row of shown) if (!kept.has(row)) row.remove();
    for (const row of wanted) end.before(row);
    return true;
  }

  #grow(): void {
    if (this.#limit >= this.#ids.length) return;
    this.#limit += PAGE_SIZE;
    this.#fill();
    // An end still in view after growing reports nothing, so ask again.
    this.#observer?.unobserve(this.#all().end);
    this.#observer?.observe(this.#all().end);
  }

  public setServers(servers: readonly Server[]): void {
    this.#servers = new Map(servers.map((server) => [server.id, server]));
    this.#observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) this.#grow();
    });
    this.#observer.observe(this.#all().end);
  }

  public refreshAges(now: number): void {
    this.#now = now;
    this.#age(this.#all().list);
  }

  public show(ids: readonly string[]): void {
    const isSame = ids.length === this.#ids.length && ids.every((id, index) => id === this.#ids[index]);
    if (isSame) return;
    this.#ids = ids;
    this.#limit = PAGE_SIZE;
    const { empty, list } = this.#all();
    empty.hidden = ids.length > 0;
    if (this.#fill()) list.scrollTop = 0;
  }
}
