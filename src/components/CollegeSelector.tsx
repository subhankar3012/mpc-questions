import { Building2 } from "lucide-react";
import { useEffect, useMemo } from "react";
import { SelectDropdown, type DropdownOption } from "@/components/SelectDropdown";
import { useQuery } from "@/hooks/useQuery";
import { getColleges } from "@/services/api";
import type { College } from "@/types";

export interface CollegeSelectorProps {
  value: string;
  onChange: (collegeId: string, college?: College) => void;
  includeAllOption?: boolean;
  allOptionLabel?: string;
  disabled?: boolean;
  required?: boolean;
  searchable?: boolean;
  clearable?: boolean;
  label?: string;
  placeholder?: string;
  className?: string;
  icon?: React.ReactNode;
}

export function CollegeSelector({
  value,
  onChange,
  includeAllOption = false,
  allOptionLabel = "All Colleges",
  disabled = false,
  required = false,
  searchable = true,
  clearable = false,
  label = "College",
  placeholder = "Select college...",
  className,
  icon,
}: CollegeSelectorProps) {
  const collegesQuery = useQuery(getColleges);
  const colleges = collegesQuery.data ?? [];

  // Match current value by ID or slug
  const matchedCollege = useMemo(() => {
    if (!value) return undefined;
    return colleges.find((c) => c.id === value || c.slug === value);
  }, [colleges, value]);

  const selectedValue = matchedCollege ? matchedCollege.id : value;

  const options: DropdownOption[] = useMemo(() => {
    const list: DropdownOption[] = [];
    if (includeAllOption) {
      list.push({
        value: "",
        label: allOptionLabel,
        badge: "Archive Scope",
      });
    }

    colleges.forEach((c) => {
      list.push({
        value: c.id,
        label: c.name,
        sublabel: c.location || (c.city && c.state ? `${c.city}, ${c.state}` : undefined),
        badge: c.code || c.shortName || undefined,
      });
    });

    return list;
  }, [colleges, includeAllOption, allOptionLabel]);

  const handleChange = (val: string) => {
    const col = colleges.find((c) => c.id === val);
    onChange(val, col);
  };

  return (
    <SelectDropdown
      label={label}
      value={selectedValue}
      options={options}
      onChange={handleChange}
      disabled={disabled || collegesQuery.loading}
      placeholder={collegesQuery.loading ? "Loading colleges..." : placeholder}
      searchable={searchable}
      clearable={clearable}
      className={className}
      icon={icon ?? <Building2 className="h-4 w-4 text-[#667085]" />}
      required={required}
    />
  );
}
