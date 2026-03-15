'use client';

import React from 'react';
import { CheckCircle2 } from 'lucide-react';

interface Step {
  number: number;
  label: string;
  completed?: boolean;
}

interface ProgressStepperProps {
  steps: Step[];
  currentStep: number;
}

export function ProgressStepper({ steps, currentStep }: ProgressStepperProps) {
  return (
    <div className="progress-stepper w-full">
      {steps.map((step, index) => (
        <React.Fragment key={step.number}>
          {/* Step Circle and Label */}
          <div
            className={`stepper-step flex-shrink-0 ${
              step.completed ? 'completed' : currentStep === step.number ? 'active' : ''
            }`}
          >
            <div className="stepper-circle relative">
              {step.completed ? (
                <CheckCircle2 size={20} className="text-white" />
              ) : (
                <span>{step.number}</span>
              )}
            </div>
            <span className="stepper-label hidden sm:inline whitespace-nowrap">
              {step.label}
            </span>
          </div>

          {/* Connector Line (not after last step) */}
          {index < steps.length - 1 && (
            <div
              className={`stepper-line flex-grow mx-2 ${
                step.completed ? 'active' : ''
              }`}
            />
          )}
        </React.Fragment>
      ))}
    </div>
  );
}
