# Bookstore Microservices

## Run

1. `docker compose up --build -d`
2. Visit http://localhost:8000
3. RabbitMQ Management: http://localhost:15672
   - Username: `guest`
   - Password: `guest`

Default web login:

- Username: `admin`
- Password: `admin`

## Services

- Frontend: http://localhost:8000
- API Gateway: http://localhost:8000
- User Service: http://localhost:8001/users
- Product Service: http://localhost:8002/products
- Order Service: http://localhost:8003/orders

## Submission

Evidence screenshots and logs are in `submission-evidence/`.
The ZIP file `Lab5-submission-evidence.zip` contains the generated evidence files.

Before submitting to GitHub, create the required repository and run the provided script from the parent `Lab5` directory:

```powershell
python clean_and_push.py --dir bookstore-microservices --repo https://github.com/<your-username>/git-bookstore-microservices-<StudentID>-<FullName>.git
```
