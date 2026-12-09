PS C:\Users\ASHUTOSH\OneDrive\Pictures\Desktop\hack\backend> .\.venv\Scripts\python.exe -c "import asyncio; from sqlalchemy import text; from app.core.database import get_engine; asyncio.run((lambda e: (lambda: __import__('asyncio').sleep(0))())(e))"
Traceback (most recent call last):
  File "<string>", line 1, in <module>
NameError: name 'e' is not defined
PS C:\Users\ASHUTOSH\OneDrive\Pictures\Desktop\hack\backend> .\.venv\Scripts\python.exe -c "import asyncio, sqlalchemy as sa; from app.core.database import get_engine; asyncio.run((async_fn := (lambda: None))())"
Traceback (most recent call last):
  File "<string>", line 1, in <module>
  File "C:\Users\ASHUTOSH\AppData\Local\Programs\Python\Python312\Lib\asyncio\runners.py", line 195, in run
    return runner.run(main)
           ^^^^^^^^^^^^^^^^
  File "C:\Users\ASHUTOSH\AppData\Local\Programs\Python\Python312\Lib\asyncio\runners.py", line 89, in run
    raise ValueError("a coroutine was expected, got {!r}".format(coro))
ValueError: a coroutine was expected, got None
PS C:\Users\ASHUTOSH\OneDrive\Pictures\Desktop\hack\backend> .\.venv\Scripts\python.exe -c "import asyncio; from sqlalchemy import text; from app.core.database import get_engine; async def main(): e = get_engine(); async with e.begin() as c: await c.execute(text(\"UPDATE users SET role = 'ADMIN'\")); await e.dispose(); asyncio.run(main())"
  File "<string>", line 1
    import asyncio; from sqlalchemy import text; from app.core.database import get_engine; async def main(): e = get_engine(); async with e.begin() as c: await c.execute(text(" UPDATE users SET role = ADMIN \));
                                                                                                 
                                                                              ^
SyntaxError: unterminated string literal (detected at line 1)
PS C:\Users\ASHUTOSH\OneDrive\Pictures\Desktop\hack\backend> 