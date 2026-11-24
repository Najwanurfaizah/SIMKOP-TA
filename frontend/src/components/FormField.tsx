import React from 'react';

interface FormFieldProps {
  label: string;
  htmlFor?: string;
  span2?: boolean;
  children: React.ReactNode;
}

/** Pembungkus label + kontrol form. */
const FormField = ({ label, htmlFor, span2, children }: FormFieldProps) => (
  <div className="form-group" style={span2 ? { gridColumn: 'span 2' } : undefined}>
    <label className="form-label" htmlFor={htmlFor}>{label}</label>
    {children}
  </div>
);

export default FormField;
