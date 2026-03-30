import { ValidationError } from 'class-validator';
import { ERROR_CODES } from '../constants/error-codes';

export function mapValidationErrors(errors: ValidationError[]) {
  return errors.map((err) => {
    const constraintKey = Object.keys(err.constraints || {})[0];

    let code = ERROR_CODES.VALIDATION_ERROR;

    switch (constraintKey) {
      case 'matches':
        code = ERROR_CODES.PASSWORD_INVALID;
        break;
      case 'isEmail':
        code = ERROR_CODES.EMAIL_INVALID;
        break;
      case 'isNotEmpty':
        code = ERROR_CODES.REQUIRED;
        break;
      case 'minLength':
        code = ERROR_CODES.MIN_LENGTH_ERROR;
        break;
    }

    return {
      field: err.property,
      code,
    };
  });
}
