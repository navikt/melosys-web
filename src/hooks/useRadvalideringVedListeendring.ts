import { useEffect, useState } from "react";
import {
  Control,
  FieldArrayPath,
  FieldValues,
  get,
  Resolver,
  set,
  useFieldArray,
  UseFieldArrayProps,
  UseFieldArrayReturn,
} from "react-hook-form";

type Feil = { type?: unknown; message?: unknown; root?: { type?: unknown; message?: unknown } } | undefined;

// Kriteriet useFieldArray brukte før react-hook-form 7.92 for å publisere valideringen etter en listeendring.
// Radfeil har verken type eller melding, så bare endringer i rotfeilen (f.eks. «Minst en periode») ble vist.
const skalPubliseres = (eksisterende: Feil, ny: Feil) => {
  if (!eksisterende) return Boolean(ny?.type);
  const eksisterendeType = eksisterende.type ?? eksisterende.root?.type;
  const eksisterendeMelding = eksisterende.message ?? eksisterende.root?.message;
  if (!ny) return Boolean(eksisterendeType);
  return eksisterendeType !== ny.type || eksisterendeMelding !== ny.message;
};

const lagRadvalidering = () => {
  const ventendeListeendringer = new Set<string>();
  // Lister der useFieldArray sin effekt validerer akkurat nå. Et trigger-kall rett etter en listeendring
  // skjer før effekten, og skal valideres som vanlig.
  const listerUnderValidering = new Set<string>();
  let control: Control<any, any, any> | undefined;

  return {
    resolver:
      <TFieldValues extends FieldValues, TContext, TTransformedValues>(
        resolver: Resolver<TFieldValues, TContext, TTransformedValues>,
      ): Resolver<TFieldValues, TContext, TTransformedValues> =>
      async (values, context, options) => {
        const navn = options.names?.length === 1 ? options.names[0] : undefined;
        // En validering som dekker lista før effekten har kjørt (f.eks. trigger i samme handler) er eksplisitt,
        // og da skal effektens validering publiseres som vanlig.
        for (const liste of ventendeListeendringer) {
          if (options.names?.some((n) => n === liste || n.startsWith(`${liste}.`) || n.startsWith(`${liste}[`))) {
            ventendeListeendringer.delete(liste);
          }
        }
        const erListeendring = navn !== undefined && listerUnderValidering.delete(navn);
        const resultat = await resolver(values, context, options);
        if (!erListeendring || !control) return resultat;

        const eksisterende: Feil = control.getFieldState(navn).error;
        if (skalPubliseres(eksisterende, get(resultat.errors, navn))) return resultat;

        const errors = { ...resultat.errors };
        set(errors, navn, eksisterende);
        return { ...resultat, errors } as typeof resultat;
      },
    merkListeendring: (navn: string) => ventendeListeendringer.add(navn),
    startValidering: (navn: string, nyControl: Control<any, any, any>) => {
      control = nyControl;
      if (ventendeListeendringer.delete(navn)) listerUnderValidering.add(navn);
    },
    avsluttValidering: (navn: string) => listerUnderValidering.delete(navn),
  };
};

export type Radvalidering = ReturnType<typeof lagRadvalidering>;

/**
 * Fra og med react-hook-form 7.92 viser useFieldArray feil i alle rader rett etter append/remove,
 * også i rader saksbehandler ikke har rørt. Denne hooken beholder oppførselen fra 7.91: radfeil
 * vises først når feltet endres eller skjemaet valideres med trigger/submit.
 *
 * Bruk `radvalidering.resolver(...)` i useForm og `useFeltlisteMedRadvalidering` i stedet for useFieldArray.
 */
export const useRadvalideringVedListeendring = (): Radvalidering => useState(lagRadvalidering)[0];

export const useFeltlisteMedRadvalidering = <
  TFieldValues extends FieldValues = FieldValues,
  TFieldArrayName extends FieldArrayPath<TFieldValues> = FieldArrayPath<TFieldValues>,
  TKeyName extends string = "id",
  TTransformedValues = TFieldValues,
>(
  props: UseFieldArrayProps<TFieldValues, TFieldArrayName, TKeyName, TTransformedValues>,
  radvalidering: Radvalidering,
): UseFieldArrayReturn<TFieldValues, TFieldArrayName, TKeyName> => {
  const { name } = props;

  // Effektene kjører i rekkefølge, og rammer inn effekten i useFieldArray som validerer etter listeendringen.
  useEffect(() => {
    radvalidering.startValidering(name, props.control as unknown as Control);
  });
  const feltliste = useFieldArray(props);
  useEffect(() => {
    radvalidering.avsluttValidering(name);
  });

  const medMerking = <TOperasjon extends (...args: any[]) => void>(operasjon: TOperasjon) =>
    ((...args: Parameters<TOperasjon>) => {
      radvalidering.merkListeendring(name);
      operasjon(...args);
    }) as TOperasjon;

  return {
    ...feltliste,
    append: medMerking(feltliste.append),
    prepend: medMerking(feltliste.prepend),
    insert: medMerking(feltliste.insert),
    remove: medMerking(feltliste.remove),
    swap: medMerking(feltliste.swap),
    move: medMerking(feltliste.move),
    update: medMerking(feltliste.update),
    replace: medMerking(feltliste.replace),
  };
};
