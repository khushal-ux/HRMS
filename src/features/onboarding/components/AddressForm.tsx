
import React from "react";
import { useForm, useWatch } from "react-hook-form";
import * as yup from "yup";
import { yupResolver } from "@hookform/resolvers/yup";
import { MapPin, Home } from "lucide-react";
import { updateAddresses } from "../api/onboardingApi";

interface AddressFormProps {
  onSuccess?: () => void;
}

const singleAddressSchema = yup.object({
  addressLine: yup.string().required("Address is required"),
  city: yup.string().required("City is required"),
  state: yup.string().required("State is required"),
  postalCode: yup
    .string()
    .required("Postal code is required")
    .matches(/^[0-9]{6}$/, "Enter a valid 6-digit PIN code"),
  country: yup.string().required("Country is required"),
});

const addressSchema = yup.object({
  currentAddress: singleAddressSchema.required(),
  permanentAddress: singleAddressSchema.required(),
});

type AddressFormValues = yup.InferType<typeof addressSchema>;

const emptyAddress: AddressFormValues["currentAddress"] = {
  addressLine: "",
  city: "",
  state: "",
  postalCode: "",
  country: "India",
};

export const AddressForm: React.FC<AddressFormProps> = ({ onSuccess }) => {
  const {
    register,
    control,
    handleSubmit,
    setValue,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<AddressFormValues>({
    resolver: yupResolver(addressSchema),
    mode: "onBlur",
    defaultValues: {
      currentAddress: { ...emptyAddress },
      permanentAddress: { ...emptyAddress },
    },
  });

  const currentAddress = useWatch({
    control,
    name: "currentAddress",
  });

  const [sameAsCurrent, setSameAsCurrent] = React.useState(false);

  const copyCurrentAddress = (checked: boolean) => {
    setSameAsCurrent(checked);

    if (checked && currentAddress) {
      (Object.keys(emptyAddress) as Array<keyof typeof emptyAddress>).forEach(
        (field) => {
          setValue(
            `permanentAddress.${field}`,
            currentAddress[field] ?? "",
            {
              shouldValidate: true,
              shouldDirty: true,
            }
          );
        }
      );

      clearErrors("permanentAddress");
    }
  };

  const inputClass =
    "w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-700 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500";

  const labelClass = "mb-1.5 block text-sm font-medium text-slate-700";

  const onSubmit = async (data: AddressFormValues) => {
    try {
      await updateAddresses(data);
      onSuccess?.();
    } catch (error) {
      console.error("Error saving address details:", error);
    }
  };

  const renderAddressFields = (
    prefix: "currentAddress" | "permanentAddress",
    fieldErrors: typeof errors.currentAddress,
    disabled = false
  ) => (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <label className={labelClass}>Address Line *</label>
        <input
          {...register(`${prefix}.addressLine`)}
          disabled={disabled}
          placeholder="House no., street, locality"
          className={inputClass}
        />
        {fieldErrors?.addressLine && (
          <p className="mt-1 text-xs text-red-500">
            {fieldErrors.addressLine.message}
          </p>
        )}
      </div>

      <div>
        <label className={labelClass}>City *</label>
        <input
          {...register(`${prefix}.city`)}
          disabled={disabled}
          placeholder="Enter city"
          className={inputClass}
        />
        {fieldErrors?.city && (
          <p className="mt-1 text-xs text-red-500">
            {fieldErrors.city.message}
          </p>
        )}
      </div>

      <div>
        <label className={labelClass}>State *</label>
        <input
          {...register(`${prefix}.state`)}
          disabled={disabled}
          placeholder="Enter state"
          className={inputClass}
        />
        {fieldErrors?.state && (
          <p className="mt-1 text-xs text-red-500">
            {fieldErrors.state.message}
          </p>
        )}
      </div>

      <div>
        <label className={labelClass}>PIN Code *</label>
        <input
          {...register(`${prefix}.postalCode`)}
          disabled={disabled}
          placeholder="6-digit PIN code"
          maxLength={6}
          className={inputClass}
        />
        {fieldErrors?.postalCode && (
          <p className="mt-1 text-xs text-red-500">
            {fieldErrors.postalCode.message}
          </p>
        )}
      </div>

      <div>
        <label className={labelClass}>Country *</label>
        <input
          {...register(`${prefix}.country`)}
          disabled={disabled}
          placeholder="Enter country"
          className={inputClass}
        />
        {fieldErrors?.country && (
          <p className="mt-1 text-xs text-red-500">
            {fieldErrors.country.message}
          </p>
        )}
      </div>
    </div>
  );

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="w-full">
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {/* Header */}
        <div className="border-b border-slate-100 px-6 py-5 sm:px-8">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-indigo-50 p-3 text-indigo-600">
              <MapPin size={22} />
            </div>

            <div>
              <h2 className="text-lg font-semibold text-slate-800">
                Address Details
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Enter your current and permanent residential addresses.
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-7 px-6 py-6 sm:px-8">
          {/* Current Address */}
          <section>
            <div className="mb-4 flex items-center gap-2">
              <Home size={18} className="text-indigo-600" />
              <h3 className="font-semibold text-slate-800">
                Current Address
              </h3>
            </div>

            {renderAddressFields("currentAddress", errors.currentAddress)}
          </section>

          {/* Same Address Checkbox */}
          <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 p-4">
            <label className="flex cursor-pointer items-center gap-3">
              <input
                type="checkbox"
                checked={sameAsCurrent}
                onChange={(e) => copyCurrentAddress(e.target.checked)}
                className="h-4 w-4 accent-indigo-600"
              />
              <span className="text-sm font-medium text-slate-700">
                Permanent address is the same as current address
              </span>
            </label>
          </div>

          {/* Permanent Address */}
          <section>
            <div className="mb-4 flex items-center gap-2">
              <MapPin size={18} className="text-indigo-600" />
              <h3 className="font-semibold text-slate-800">
                Permanent Address
              </h3>
            </div>

            {renderAddressFields(
              "permanentAddress",
              errors.permanentAddress,
              false
            )}
          </section>
        </div>

        {/* Footer */}
        <div className="flex justify-end border-t border-slate-100 px-6 py-4 sm:px-8">
          <button
            type="submit"
            disabled={isSubmitting}
            className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? "Saving..." : "Save Address"}
          </button>
        </div>
      </div>
    </form>
  );
};
