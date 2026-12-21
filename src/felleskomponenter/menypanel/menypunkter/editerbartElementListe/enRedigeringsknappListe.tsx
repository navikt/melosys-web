import { ElementType, MouseEvent } from "react";
import type { Listefelt } from "./editerbartElementListe";
import type * as rhfFelt from "./rhfFelt";
import classNames from "classnames";
import { PlusCircleIcon } from "@navikt/aksel-icons";
import EditerbartElement, { SymbolsynlighetConfig } from "../editerbartElement";
import * as Nav from "../../../../navFrontend";

import "./enRedigeringsknappListe.less";

export interface Redigerer<T> {
  felt?: typeof rhfFelt | typeof import("../../../skjema");
  redigerbart: boolean;
  overordnetFeltNavn: string;
  verdier: T;
  settVerdi: (felt: string, verdi: any) => void;
  slett: () => void;
}

export interface RedigeringUtfort<T> {
  verdier: T[];
}

export interface RedigererPreElementer {
  felt?: Redigerer<unknown>["felt"];
  redigerbart: boolean;
  className?: string;
}

export interface RedigeringUtfortPreElementer {
  className?: string;
}

/*
 * Typene over burde egentlig kreves for komponent-props med ElementType<T>.
 * Fikk dessverre ikke til å bruke typescript med fieldarray i editbartElementListe, så derfor ligger de her.
 */

interface EnRedigeringsKnappListeProps<T> {
  redigerbart: boolean;
  tittelIkon?: ElementType;
  harData: () => boolean;
  fields: Listefelt<T>;
  settFeltVerdi: (felt: string, verdi: any) => void;
  tittelUnderstrek: boolean;
  elementUnderstrek?: boolean;
  redigererPreElementerKomponent?: ElementType;
  redigeringUtfortPreElementerKomponent?: ElementType;
  redigererKomponent: ElementType;
  redigeringUtfortKomponent: ElementType;
  ingenDataKomponent?: ElementType;
  tittelTekst: string;
  leggTil: () => void;
  leggTilTekst: string;
  kanLeggeTilFlereElementer?: boolean;
  onBinClick?: (index: number) => void;
  symbolsynlighet?: SymbolsynlighetConfig;
  onLagreClick?: (e: MouseEvent) => boolean | Promise<boolean>;
}

function EnRedigeringsKnappListe<T>({
  redigerbart,
  tittelIkon,
  harData,
  fields,
  settFeltVerdi,
  tittelUnderstrek,
  elementUnderstrek = false,
  redigererPreElementerKomponent,
  redigeringUtfortPreElementerKomponent,
  redigererKomponent,
  redigeringUtfortKomponent,
  ingenDataKomponent,
  tittelTekst,
  leggTil,
  leggTilTekst,
  kanLeggeTilFlereElementer = true,
  onBinClick,
  symbolsynlighet,
  onLagreClick,
}: EnRedigeringsKnappListeProps<T>) {
  const RedigererKomponent = redigererKomponent;
  const RedigeringUtfortKomponent = redigeringUtfortKomponent;
  const IngenDataKomponent = ingenDataKomponent;
  const RedigererPreElementerKomponent = redigererPreElementerKomponent;
  const RedigeringUtfortPreElementerKomponent = redigeringUtfortPreElementerKomponent;

  const elementer = fields.getAll();

  const ingenDataRender = IngenDataKomponent
    ? (apneRedigering: () => void) => (
        <>
          <div className="ingen__data__container">
            <IngenDataKomponent />
          </div>
          {redigerbart && (
            <Nav.Button
              variant="tertiary"
              onClick={() => {
                apneRedigering();
                leggTil();
              }}
              icon={<PlusCircleIcon />}
            >
              {leggTilTekst}
            </Nav.Button>
          )}
        </>
      )
    : undefined;

  const binClickHandler = () => {
    if (onBinClick) onBinClick(-1);
    fields.removeAll();
  };

  return (
    <EditerbartElement
      className="en__redigeringsknapp__liste"
      redigerbart={redigerbart}
      tittel={tittelTekst}
      tittelIkon={tittelIkon}
      tittelUnderstrek={tittelUnderstrek}
      onBinClick={binClickHandler}
      harData={harData()}
      symbolsynlighet={symbolsynlighet}
      visLagreKnappBareHvisHarData
      onLagreClick={onLagreClick}
      redigererRender={() => (
        <div>
          {RedigererPreElementerKomponent && (
            <RedigererPreElementerKomponent
              felt={fields.rhf?.felt}
              className="redigerer-pre-elementer-komponent"
              redigerbart={redigerbart}
            />
          )}
          {elementer.map((element, index) => {
            const overordnetFeltNavn = fields.rhf ? `${fields.name}.${index}` : `${fields.name}[${index}]`;
            const settVerdi = (feltNavn: string, verdi: any) =>
              settFeltVerdi(`${overordnetFeltNavn}.${feltNavn}`, verdi);
            const slett = () => fields.remove(index);

            const elementContainerCls = classNames({ element__container__understrek: elementUnderstrek });

            return (
              <div className={elementContainerCls} key={fields.rhf?.rader[index]?.id ?? index}>
                <RedigererKomponent
                  felt={fields.rhf?.felt}
                  redigerbart={redigerbart}
                  overordnetFeltNavn={overordnetFeltNavn}
                  verdier={element}
                  settVerdi={settVerdi}
                  slett={slett}
                />
              </div>
            );
          })}
          {redigerbart && kanLeggeTilFlereElementer && (
            <div>
              <Nav.Button variant="tertiary" onClick={leggTil} icon={<PlusCircleIcon />}>
                {leggTilTekst}
              </Nav.Button>
            </div>
          )}
        </div>
      )}
      redigeringUtfortRender={() => (
        <>
          {RedigeringUtfortPreElementerKomponent && (
            <RedigeringUtfortPreElementerKomponent className="redigering-utfort-pre-elementer-komponent" />
          )}
          <RedigeringUtfortKomponent verdier={elementer} />
        </>
      )}
      ingenDataRender={ingenDataRender}
    />
  );
}

export default EnRedigeringsKnappListe;
