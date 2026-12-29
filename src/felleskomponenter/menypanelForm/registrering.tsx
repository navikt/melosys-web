import { mottatteOpplysningerOperations } from "../../ducks/mottatteOpplysninger";
import { useDispatch } from "../../hooks";
import Menypanel from "../menypanel";

export default function Registrering({ startOgVisOppfriskModal }: { startOgVisOppfriskModal: () => void }) {
  const dispatch = useDispatch();

  const lagreOgOppfrisk = async () => {
    await dispatch(mottatteOpplysningerOperations.lagreFraState());
    startOgVisOppfriskModal();
  };

  return <Menypanel lagreSoknadOgOppfriskSaksopplysninger={lagreOgOppfrisk} />;
}
