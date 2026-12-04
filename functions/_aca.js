// Premium tax credit parameters for 2027 coverage.
// Applicable percentages: IRS Rev. Proc. 2026-26. Poverty guidelines: HHS 2026 (used for 2027 coverage).
export const ACA = {
  year: 2027,
  bands: [ // [from %FPL, to %FPL, initial %, final %]
    [0, 133, 2.15, 2.15], [133, 150, 3.23, 4.30], [150, 200, 4.30, 6.78], [200, 250, 6.78, 8.66], [250, 300, 8.66, 10.22], [300, 400, 10.22, 10.22],
  ],
  fpl: { base: [15960, 5680], AK: [19950, 7100], HI: [18360, 6530] }, // [1 person, each additional]
};
