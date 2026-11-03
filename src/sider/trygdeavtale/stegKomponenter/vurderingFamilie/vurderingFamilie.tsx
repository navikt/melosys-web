import { useEffect } from "react";
import { FieldValues, useForm, useWatch } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import { KTObject } from "@navikt/melosys-kodeverk";

import * as Api from "../../../../services/api";
import * as Mui from "../../../../felleskomponenter/ui";
import * as Nav from "../../../../navFrontend";
import * as Forms from "../../../../felleskomponenter/forms";
import * as Utils from "../../../../utils";

import LabelMedHjelpetekst from "../../../../felleskomponenter/labelMedHjelpetekst";
import { BOOLSK_STRING } from "../../../../constants";
import { StegStatus } from "../../stegvelger";

import vurdering_familie from "./vurderingFamilieSchema";

import "./vurderingFamilie.less";
import { HJELPETEKST, OBS_TEKST } from "./tekster";
import { Stack } from "@navikt/ds-react";

// Friteksten om barn er felles, men backend nullstiller den for barn som er omfattet
export const finnBarnFritekst = (resultat: Api.Trygdeavtale.Resultat) =>
  resultat.barn?.find((barn) => barn.begrunnelseFritekst)?.begrunnelseFritekst || null;

const lagDefaultValues = (data: Api.Trygdeavtale.StegData, resultat: Api.Trygdeavtale.Resultat) => ({
  barn: {
    fritekst: finnBarnFritekst(resultat) || "",
    ...Object.fromEntries(
      data.barnValg
        ? data.barnValg.map((barn) => [
            barn.uuid,
            {
              innvilget: Utils.streng.boolTilUppercaseStreng(
                resultat.barn?.find((x: Api.Trygdeavtale.Familiemedlem) => x.uuid === barn.uuid)?.omfattet,
              ),
              begrunnelse:
                resultat.barn?.find((x: Api.Trygdeavtale.Familiemedlem) => x.uuid === barn.uuid)?.begrunnelseKode || "",
            },
          ])
        : [],
    ),
  },
  ektefelle: data.ektefelleValg
    ? {
        fritekst: resultat.ektefelle?.begrunnelseFritekst || "",
        innvilget: Utils.streng.boolTilUppercaseStreng(resultat.ektefelle?.omfattet),
        begrunnelse: resultat.ektefelle?.begrunnelseKode || "",
      }
    : {},
});

interface FamilieProps {
  innvilget: string | null;
  begrunnelse: string | null;
}

interface BarnProps {
  [key: string]: FamilieProps;
}

interface FormValuesProps {
  barn?: BarnProps & {
    fritekst: string | null;
  };
  ektefelle?: FamilieProps & {
    fritekst: string | null;
  };
}

interface Props {
  data: Api.Trygdeavtale.StegData;
  fortsett: () => void;
  tilbake: () => void;
  redigerbart: boolean;
  resultat: Api.Trygdeavtale.Resultat;
  steg: Api.Trygdeavtale.Steg;
  oppdaterFlyt: (resultat: Api.Trygdeavtale.Resultat) => void;
  aktivtSteg: boolean;
}

function VurderingFamilie({ data, fortsett, tilbake, redigerbart, resultat, steg, oppdaterFlyt, aktivtSteg }: Props) {
  const {
    barnValg: tilknyttedeBarn,
    barnBegrunnelseValg,
    ektefelleValg: tilknyttetEktefelle,
    ektefelleBegrunnelseValg,
  } = data;
  const {
    control,
    formState: { isValid: formIsValid },
  } = useForm({
    resolver: yupResolver<FieldValues, unknown, FieldValues>(vurdering_familie),
    mode: "onChange",
    defaultValues: lagDefaultValues(data, resultat),
  });
  const formValues = useWatch({ control }) as FormValuesProps;

  const erIkkeInnvilget = (innvilget?: string | null): boolean => innvilget === BOOLSK_STRING.USANN;
  const finnBarn = (uuid: string, barn?: BarnProps): undefined | FamilieProps => barn && barn[uuid];

  const oppdaterFlytMedFamilie = () => {
    if (!redigerbart || !formValues?.barn || !formValues?.ektefelle || !aktivtSteg) return;
    oppdaterFlyt({
      ...resultat,
      barn:
        tilknyttedeBarn && !Utils._isEmpty(tilknyttedeBarn)
          ? [
              ...tilknyttedeBarn.map((barn) => ({
                uuid: barn?.uuid || "",
                omfattet: Utils.streng.uppercaseStrengTilBool(finnBarn(barn?.uuid, formValues.barn)?.innvilget),
                begrunnelseKode: finnBarn(barn?.uuid, formValues.barn)?.begrunnelse || null,
                begrunnelseFritekst: formValues.barn?.fritekst || null,
              })),
            ]
          : [],
      ektefelle: tilknyttetEktefelle
        ? {
            uuid: tilknyttetEktefelle?.uuid || "",
            omfattet: Utils.streng.uppercaseStrengTilBool(formValues.ektefelle.innvilget),
            begrunnelseKode: formValues.ektefelle.begrunnelse,
            begrunnelseFritekst: formValues.ektefelle.fritekst,
          }
        : null,
    });
  };

  useEffect(() => {
    oppdaterFlytMedFamilie();
  }, [formValues?.barn, formValues?.ektefelle]);

  useEffect(() => {
    if (steg.status !== StegStatus.FERDIG && aktivtSteg) {
      oppdaterFlytMedFamilie();
    }
  }, [aktivtSteg, steg.status]);

  return (
    <div className="vurderingFamilie">
      <Nav.Heading level="1" className="stegvelgertittel">
        Familie
      </Nav.Heading>

      {Utils._isEmpty(tilknyttedeBarn) && !tilknyttetEktefelle ? (
        <div>
          <Nav.Alert className="alertstripe" variant="info">
            Ingen medfølgende familiemedlemmer.
            <br />
            {OBS_TEKST}
          </Nav.Alert>
        </div>
      ) : (
        <div>
          {!Utils._isEmpty(tilknyttedeBarn) && (
            <Nav.Fieldset
              legend={<h2 className="typo-undertittel">Skal barn oppgitt i søknaden innvilges medlemskap?</h2>}
            >
              {tilknyttedeBarn?.map(
                (barn: Api.Trygdeavtale.FamilieValg) =>
                  finnBarn(barn?.uuid, formValues.barn) && (
                    <Nav.Row key={barn.uuid}>
                      <Nav.Column lg="6">
                        <Forms.RadioGroup
                          legend={`${Utils.streng.storeForbokstaver(barn.navn)} (F.dato-/f.nr./d-nr.: ${barn.fnr})`}
                          readOnly={!redigerbart}
                          name={`barn.${barn.uuid}.innvilget`}
                          control={control}
                        >
                          <Stack gap="space-24" direction={{ xs: "column", sm: "row" }} wrap={false}>
                            <Nav.Radio value={BOOLSK_STRING.SANN}>Ja</Nav.Radio>
                            <Nav.Radio value={BOOLSK_STRING.USANN}>Nei</Nav.Radio>
                          </Stack>
                        </Forms.RadioGroup>
                        {erIkkeInnvilget(finnBarn(barn?.uuid, formValues.barn)?.innvilget) && (
                          <Forms.Select
                            label="Begrunnelse"
                            name={`barn.${barn.uuid}.begrunnelse`}
                            control={control}
                            emptyFieldDisabled={!redigerbart || !!finnBarn(barn?.uuid, formValues.barn)?.begrunnelse}
                            readOnly={!redigerbart}
                          >
                            {barnBegrunnelseValg?.map((begrunnelse: KTObject) => (
                              <option key={begrunnelse.kode} value={begrunnelse.kode}>
                                {begrunnelse.term}
                              </option>
                            ))}
                          </Forms.Select>
                        )}
                      </Nav.Column>
                    </Nav.Row>
                  ),
              )}
              {tilknyttedeBarn?.some((barn: Api.Trygdeavtale.FamilieValg) =>
                erIkkeInnvilget(finnBarn(barn?.uuid, formValues.barn)?.innvilget),
              ) && (
                <div className="fritekstWrapper--barn">
                  <LabelMedHjelpetekst
                    label="Fritekst til avsnitt om barn i vedtaksbrev"
                    hjelpetekst={HJELPETEKST}
                    bold
                  />
                  <Forms.HtmlEditor
                    name="barn.fritekst"
                    control={control}
                    className="fritekst"
                    disabled={!redigerbart}
                  />
                </div>
              )}
            </Nav.Fieldset>
          )}
          <br />
          {tilknyttetEktefelle && (
            <Nav.Fieldset legend="Ektefelle/partner/samboer">
              <Nav.Row>
                <Nav.Column lg="6">
                  <Forms.RadioGroup
                    legend={`${Utils.streng.storeForbokstaver(tilknyttetEktefelle.navn)} (F.dato-/f.nr./d-nr.: ${
                      tilknyttetEktefelle.fnr
                    })`}
                    readOnly={!redigerbart}
                    name="ektefelle.innvilget"
                    control={control}
                  >
                    <Stack gap="space-24" direction={{ xs: "column", sm: "row" }} wrap={false}>
                      <Nav.Radio value={BOOLSK_STRING.SANN}>Ja</Nav.Radio>
                      <Nav.Radio value={BOOLSK_STRING.USANN}>Nei</Nav.Radio>
                    </Stack>
                  </Forms.RadioGroup>
                  {erIkkeInnvilget(formValues.ektefelle?.innvilget) && (
                    <Forms.Select
                      label="Begrunnelse"
                      name="ektefelle.begrunnelse"
                      control={control}
                      emptyFieldDisabled={!redigerbart || !!formValues.ektefelle?.begrunnelse}
                      readOnly={!redigerbart}
                    >
                      {ektefelleBegrunnelseValg?.map((begrunnelse: KTObject) => (
                        <option key={begrunnelse.kode} value={begrunnelse.kode}>
                          {begrunnelse.term}
                        </option>
                      ))}
                    </Forms.Select>
                  )}
                </Nav.Column>
              </Nav.Row>
              {erIkkeInnvilget(formValues.ektefelle?.innvilget) && (
                <div className="fritekstWrapper">
                  <LabelMedHjelpetekst
                    label="Fritekst til avsnitt om ektefelle/samboer i vedtaksbrev"
                    hjelpetekst={HJELPETEKST}
                  />
                  <Forms.HtmlEditor
                    name="ektefelle.fritekst"
                    control={control}
                    className="fritekst"
                    disabled={!redigerbart}
                  />
                </div>
              )}
            </Nav.Fieldset>
          )}
        </div>
      )}

      <Mui.StegKnapper
        bekreftKnappProps={{
          onClick: fortsett,
          disabled: steg.status !== StegStatus.FERDIG || !formIsValid || !redigerbart,
        }}
        tilbakeKnappProps={{ onClick: tilbake, disabled: !redigerbart }}
      />
    </div>
  );
}

export default VurderingFamilie;
