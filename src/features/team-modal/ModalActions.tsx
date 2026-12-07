import { createContext, useContext, type Dispatch } from "react";
import type { ModalAction } from "./modalState";

// Lets anything inside the pop-up change it without passing dispatch down every level.
export const ModalDispatch = createContext<Dispatch<ModalAction>>(() => {});
export const useModalDispatch = () => useContext(ModalDispatch);
