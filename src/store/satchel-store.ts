import { create } from "zustand";

/** A short message about something that has just happened. */
export interface Notice {
  id: number;
  text: string;
}

interface SatchelStore {
  isOpen: boolean;
  view: "things" | "crafting";
  notice: Notice | null;
}

/** What the satchel shows. What is in it belongs to the world. */
export const useSatchelStore = create<SatchelStore>(() => ({ isOpen: false, view: "things", notice: null }));

let notices = 0;
export const satchel = {
  open: (view: SatchelStore["view"] = "things") => useSatchelStore.setState({ isOpen: true, view }),
  close: () => useSatchelStore.setState({ isOpen: false }),
  show: (view: SatchelStore["view"]) => useSatchelStore.setState({ view }),
  tell: (text: string) => useSatchelStore.setState({ notice: { id: ++notices, text } }),
  forget: (id: number) => useSatchelStore.setState(({ notice }) => (notice?.id === id ? { notice: null } : {})),
};
