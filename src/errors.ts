export class CustomError extends Error {
  status: number;

  constructor(public message: string, status: number = 418) {
    super(message);
    this.status = status;
  }

  toResponse() {
    return Response.json(
      {
        error: this.message,
        code: this.status,
      },
      {
        status: this.status,
      }
    );
  }
}

export class UnauthorizedError extends CustomError {
  constructor(public message: string = 'Unauthorized') {
    super(message, 401);
  }
}

export class RequestError extends CustomError {
  constructor(public message: string = 'Bad Request') {
    super(message, 400);
  }
}
