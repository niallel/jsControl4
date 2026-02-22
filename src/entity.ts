import type { C4Director } from "./director.js";

/** Base class for Control4 item wrappers. */
export class C4Entity {
  /** Director connection used for API requests. */
  director: C4Director;
  /** Numeric Control4 item id. */
  item_id: number;

  /**
   * @param director Director connection instance.
   * @param item_id Control4 item id.
   */
  constructor(director: C4Director, item_id: number) {
    this.director = director;
    this.item_id = Number(item_id);
  }
}
