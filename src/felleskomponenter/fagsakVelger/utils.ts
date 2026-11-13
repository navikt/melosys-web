import MKV from "../../melosyskodeverk";
import { skalViseIngenFlyt } from "../../url";

/** Verdien FagsakVelger setter i saksnummer når saksbehandler velger «Opprett ny sak». */
export const OPPRETT_NY_SAK = "-1";

export const skalViseSoknadsperiodeOgLand = (
  sakstype?: string | null,
  sakstema?: string | null,
  behandlingstema?: string | null,
  behandlingstype?: string | null,
  erPensjonistToggleEnabled = false,
  erPensjonistToggleEnabled_EØS = false,
): boolean =>
  !!sakstype &&
  sakstype === MKV.Koder.sakstyper.EU_EOS &&
  !!sakstema &&
  !!behandlingstema &&
  !!behandlingstype &&
  behandlingstema !== MKV.Koder.behandlinger.behandlingstema.IKKE_YRKESAKTIV &&
  behandlingstema !== MKV.Koder.behandlinger.behandlingstema.A1_ANMODNING_OM_UNNTAK_PAPIR &&
  behandlingstema !== MKV.Koder.behandlinger.behandlingstema.PENSJONIST &&
  !skalViseIngenFlyt(
    sakstype,
    sakstema,
    behandlingstema,
    behandlingstype,
    erPensjonistToggleEnabled,
    erPensjonistToggleEnabled_EØS,
  );
