import { reduserMedSoknadsbilde } from "./reducer";
import { configureStore } from "@reduxjs/toolkit";

export const store = configureStore({
  reducer: reduserMedSoknadsbilde,
});
