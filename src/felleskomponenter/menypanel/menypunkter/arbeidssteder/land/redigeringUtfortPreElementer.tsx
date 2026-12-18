import { useWatch } from "react-hook-form";
import IkkeEditerbareArbeidPaaLandSporsmal, {
  IkkeEditerbareArbeidPaaLandSporsmal as Sporsmal,
} from "./ikkeEditerbareArbeidPaaLandSporsmal";

import { EnRedigeringsknappListeRedigeringUtfortPreElementer } from "../../editerbartElementListe";

function RedigeringUtfortPreElementer({ className }: EnRedigeringsknappListeRedigeringUtfortPreElementer) {
  return (
    <div className={className}>
      <IkkeEditerbareArbeidPaaLandSporsmal />
    </div>
  );
}

export default RedigeringUtfortPreElementer;

export function RedigeringUtfortPreElementerRHF({ className }: EnRedigeringsknappListeRedigeringUtfortPreElementer) {
  const [erFastArbeidssted, erHjemmekontor] = useWatch({
    name: ["arbeidPaaLand.erFastArbeidssted", "arbeidPaaLand.erHjemmekontor"],
  });
  return (
    <div className={className}>
      <Sporsmal erFastArbeidssted={erFastArbeidssted} erHjemmekontor={erHjemmekontor} />
    </div>
  );
}
