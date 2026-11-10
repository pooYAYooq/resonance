/**
 * Shared treatment for draft and published management actions.
 *
 * `min-h-11` and `sm:min-h-8` are retained from the original row classes but
 * do not set the height: the unlayered `.density-target` rule wins the cascade,
 * so rows resolve to the 44px touch minimum below 768px and the 36px desktop
 * minimum. Extracting the strings did not change those resolved values.
 */
export const managementActionGroupClass =
  "flex sm:inline-flex sm:items-center sm:rounded-lg sm:border sm:bg-card sm:p-0.5";

export const managementEditActionClass =
  "density-target min-h-11 flex-1 rounded-none hover:bg-transparent! hover:text-management-edit sm:min-h-8 sm:flex-none sm:rounded-md";

export const managementDeleteActionClass =
  "density-target min-h-11 flex-1 cursor-pointer rounded-none hover:bg-transparent! hover:text-destructive sm:min-h-8 sm:flex-none sm:rounded-md";
